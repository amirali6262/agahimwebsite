import React, {useMemo, useState} from 'react';
import {
  AlertTriangle,
  Archive,
  ArrowLeftRight,
  BarChart3,
  BellRing,
  Building2,
  CalendarDays,
  ChevronLeft,
  Edit3,
  FileSpreadsheet,
  FileText,
  FolderOpen,
  FolderPlus,
  History,
  LayoutDashboard,
  List,
  Lock,
  MessageSquare,
  Plus,
  Printer,
  Search,
  Trash2,
  UserCheck,
} from 'lucide-react';
import {
  AlertSettings,
  AttachmentMeta,
  Business,
  TAX_DOCUMENT_TYPES,
  TAX_TYPES,
  TaxAssessmentSnapshot,
  TaxCase,
  TaxDocumentType,
  TaxType,
} from '../../types/tax';
import {
  buildTaxCaseChains,
  getDueBadgeText,
  getWorkflowBadgeInfo,
  TaxCaseChain,
} from '../../utils/caseChains';
import {
  daysUntilJalaliDate,
  formatRials,
  toEnglishDigits,
  toPersianDigits,
} from '../../utils/jalali';
import {
  exportCasesToExcelCsv,
  getTaxCaseDeletionGuard,
} from '../../utils/storage';
import {AttachmentPreviewModal} from './AttachmentPreviewModal';
import {
  CaseWorkflowModal,
  WorkflowSubmissionPayload,
} from './CaseWorkflowModal';
import {FiscalYearCombobox} from './FiscalYearCombobox';
import {JalaliDeadlineCalendar} from './JalaliDeadlineCalendar';
import {TaxAnalyticsCharts} from './TaxAnalyticsCharts';
import {TaxCaseFormModal} from './TaxCaseFormModal';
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
  onAddCase: (taxCase: TaxCase) => void;
  onUpdateCase: (taxCase: TaxCase) => void;
  onDeleteCase: (caseId: string) => void;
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
  onSendDeadlineSms,
  activeTab,
  onChangeTab,
}) => {
  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingCase, setEditingCase] = useState<TaxCase | null>(null);
  const [draftTemplate, setDraftTemplate] = useState<Partial<TaxCase> | null>(
    null,
  );
  const [formInitialEditMode, setFormInitialEditMode] = useState(true);
  const [workflowCase, setWorkflowCase] = useState<TaxCase | null>(null);
  const [timelineChainId, setTimelineChainId] = useState<string | null>(null);
  const [previewAttachment, setPreviewAttachment] =
    useState<AttachmentMeta | null>(null);
  const [confirmDeleteCaseId, setConfirmDeleteCaseId] = useState<string | null>(
    null,
  );

  // Navigation & Filters
  const [filterYear, setFilterYear] = useState<number | null>(null);
  const [caseBucket, setCaseBucket] = useState<CaseBucket>('active');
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

  // Distinct fiscal years populated in this business, descending
  const populatedYears = useMemo(() => {
    const set = new Set<number>();
    for (const c of cases) set.add(c.fiscalYear);
    return Array.from(set).sort((a, b) => b - a);
  }, [cases]);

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

  // Visible chains for Cases Data List
  const visibleChains = useMemo(() => {
    const q = toEnglishDigits(searchQuery).trim().toLowerCase();
    return yearScopedChains.filter((ch) => {
      const latest = ch.latestCase;
      if (filterTaxType !== 'all' && latest.taxType !== filterTaxType) {
        return false;
      }

      if (caseBucket === 'active' && ch.isFinalized) return false;
      if (caseBucket === 'archived' && !ch.isFinalized) return false;

      if (
        filterDocType !== 'all' &&
        !ch.nodes.some((n) => n.documentType === filterDocType)
      ) {
        return false;
      }

      if (q) {
        const hay = ch.nodes
          .map(
            (n) =>
              `${toEnglishDigits(n.fiscalYear)} ${n.taxType} ${n.season || ''} ${n.documentType} ${n.documentNumber} ${n.boardInviteNumber || ''} ${n.expertOrderNumber || ''} ${n.expertName || ''} ${n.boardVerdictNumber || ''} ${n.notes}`,
          )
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
        const hay = `${toEnglishDigits(c.fiscalYear)} ${c.taxType} ${c.season || ''} ${c.documentType} ${c.documentNumber} ${c.boardInviteNumber || ''} ${c.expertOrderNumber || ''} ${c.expertName || ''} ${c.boardVerdictNumber || ''} ${c.notes}`.toLowerCase();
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
        daysLeft: daysUntilJalaliDate(c.dueDate),
      }))
      .filter(
        (item): item is {taxCase: TaxCase; daysLeft: number} =>
          item.daysLeft !== null && item.daysLeft <= alertSettings.leadDays,
      )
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
    setCaseBucket('active');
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

    const issueFinalFromSource = (
      sourceStatus:
        | 'قبول برگ تشخیص و صدور برگ قطعی'
        | 'عدم توافق - صدور برگ قطعی',
    ) => {
      onUpdateCase({
        ...source,
        workflowStatus: sourceStatus,
        article238ObjectionDate:
          payload.article238ObjectionDate ?? source.article238ObjectionDate,
        updatedAt: nowIso,
      });

      const finalCase: TaxCase = {
        id: `case_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        businessId: source.businessId,
        fiscalYear: source.fiscalYear,
        taxType: source.taxType,
        season: source.season,
        documentType: 'برگ قطعی',
        documentNumber: payload.finalDocNumber || source.documentNumber,
        issueDate: payload.finalIssueDate || source.issueDate,
        notificationDate:
          payload.finalNotificationDate || source.notificationDate,
        dueDate: payload.finalDueDate || source.dueDate,
        amountRials: source.amountRials,
        taxableIncomeRials: source.taxableIncomeRials,
        article105IncentiveRials: source.article105IncentiveRials,
        assessedTaxRials: source.assessedTaxRials,
        taxPenaltiesRials: source.taxPenaltiesRials,
        taxExemptionRials: source.taxExemptionRials,
        paidTaxRials: source.paidTaxRials,
        goodComplianceRewardRials: source.goodComplianceRewardRials,
        taxDebtRials: source.taxDebtRials,
        workflowStatus: 'برگ قطعی صادره',
        article238ObjectionDate:
          payload.article238ObjectionDate ?? source.article238ObjectionDate,
        boardObjectionDate: source.boardObjectionDate,
        boardVerdictNumber: source.boardVerdictNumber,
        boardVerdictDate: source.boardVerdictDate,
        parentCaseId: source.id,
        notes: source.notes
          ? `${source.notes} (صادره از برگ تشخیص)`
          : 'صادره از برگ تشخیص',
        attachment: payload.uploadedAttachment ?? source.attachment,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      onAddCase(finalCase);
      setWorkflowCase(null);
    };

    if (payload.path === 'accept_final') {
      issueFinalFromSource('قبول برگ تشخیص و صدور برگ قطعی');
      return;
    }

    if (payload.path === 'board_followup') {
      const appendNote = (extra?: string) => {
        if (!extra) return source.notes;
        return source.notes ? `${source.notes} | ${extra}` : extra;
      };

      if (payload.boardAction === 'invite') {
        onUpdateCase({
          ...source,
          workflowStatus: 'ابلاغ دعوت به هیات بدوی',
          boardObjectionDate:
            payload.boardObjectionDate ?? source.boardObjectionDate,
          boardInviteNumber: payload.boardInviteNumber,
          boardInviteNotificationDate: payload.boardInviteNotificationDate,
          boardHearingDate: payload.boardHearingDate,
          boardHearingTime: payload.boardHearingTime,
          dueDate: payload.boardHearingDate || source.dueDate,
          notes: appendNote(payload.boardNotes),
          stageAttachments: appendStageAttachment(
            source.stageAttachments,
            payload.uploadedAttachment,
          ),
          updatedAt: nowIso,
        });
        setWorkflowCase(null);
        return;
      }

      if (payload.boardAction === 'expert_order') {
        onUpdateCase({
          ...source,
          workflowStatus: 'ابلاغ رای هیات - اجرای قرار کارشناسی',
          boardObjectionDate:
            payload.boardObjectionDate ?? source.boardObjectionDate,
          expertOrderNumber: payload.expertOrderNumber,
          expertOrderDate: payload.expertOrderDate,
          expertName: payload.expertName,
          dueDate: payload.expertDueDate || source.dueDate,
          notes: appendNote(payload.boardNotes),
          stageAttachments: appendStageAttachment(
            source.stageAttachments,
            payload.uploadedAttachment,
          ),
          updatedAt: nowIso,
        });
        setWorkflowCase(null);
        return;
      }

      if (payload.boardAction === 'verdict_confirm') {
        onUpdateCase({
          ...source,
          workflowStatus: 'رای هیات بدوی - تایید عینی برگ تشخیص',
          boardObjectionDate:
            payload.boardObjectionDate ?? source.boardObjectionDate,
          boardVerdictNumber: payload.boardVerdictNumber,
          boardVerdictDate: payload.boardVerdictDate,
          dueDate: payload.boardVerdictDueDate || source.dueDate,
          notes: appendNote(payload.boardNotes),
          stageAttachments: appendStageAttachment(
            source.stageAttachments,
            payload.uploadedAttachment,
          ),
          updatedAt: nowIso,
        });
        setWorkflowCase(null);
        return;
      }

      if (payload.boardAction === 'verdict_adjust') {
        onUpdateCase({
          ...source,
          workflowStatus: 'رای هیات بدوی - تعدیل برگ تشخیص',
          boardObjectionDate:
            payload.boardObjectionDate ?? source.boardObjectionDate,
          boardVerdictNumber: payload.boardVerdictNumber,
          boardVerdictDate: payload.boardVerdictDate,
          updatedAt: nowIso,
        });

        const snapshot: TaxAssessmentSnapshot = {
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
        };

        const na = payload.newAssessment;
        const adjustedCase: TaxCase = {
          id: `case_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          businessId: source.businessId,
          fiscalYear: source.fiscalYear,
          taxType: source.taxType,
          season: source.season,
          documentType: 'برگ تشخیص',
          documentNumber: na?.documentNumber || source.documentNumber,
          issueDate:
            na?.issueDate ?? payload.boardVerdictDate ?? source.issueDate,
          notificationDate:
            na?.notificationDate ??
            payload.boardVerdictDate ??
            source.notificationDate,
          dueDate: na?.dueDate ?? source.dueDate,
          amountRials: na?.amountRials ?? 0,
          taxableIncomeRials: na?.taxableIncomeRials,
          article105IncentiveRials: na?.article105IncentiveRials,
          assessedTaxRials: na?.assessedTaxRials,
          taxPenaltiesRials: na?.taxPenaltiesRials,
          taxExemptionRials: na?.taxExemptionRials,
          paidTaxRials: na?.paidTaxRials,
          goodComplianceRewardRials: na?.goodComplianceRewardRials,
          taxDebtRials: na?.taxDebtRials,
          workflowStatus: 'برگ تشخیص تعدیل‌شده (رای هیات بدوی)',
          article238ObjectionDate: source.article238ObjectionDate,
          boardObjectionDate:
            payload.boardObjectionDate ?? source.boardObjectionDate,
          boardInviteNumber: source.boardInviteNumber,
          boardInviteNotificationDate: source.boardInviteNotificationDate,
          boardHearingDate: source.boardHearingDate,
          boardHearingTime: source.boardHearingTime,
          expertOrderNumber: source.expertOrderNumber,
          expertOrderDate: source.expertOrderDate,
          expertName: source.expertName,
          boardVerdictNumber: payload.boardVerdictNumber,
          boardVerdictDate: payload.boardVerdictDate,
          parentCaseId: source.id,
          previousAssessment: snapshot,
          notes:
            na?.notes ||
            'برگ تشخیص تعدیل‌شده بر اساس رای هیأت حل اختلاف بدوی',
          attachment: payload.uploadedAttachment,
          createdAt: nowIso,
          updatedAt: nowIso,
        };

        onAddCase(adjustedCase);
        setWorkflowCase(null);
      }
      return;
    }

    if (payload.article238Outcome === 'pending_238') {
      onUpdateCase({
        ...source,
        workflowStatus: 'اعتراض ماده ۲۳۸ ق.م.م',
        article238ObjectionDate: payload.article238ObjectionDate,
        boardObjectionDate: undefined,
        stageAttachments: appendStageAttachment(
          source.stageAttachments,
          payload.uploadedAttachment,
        ),
        updatedAt: nowIso,
      });
      setWorkflowCase(null);
      return;
    }

    if (payload.article238Outcome === 'agree_new_assessment') {
      onUpdateCase({
        ...source,
        workflowStatus: 'توافق ممیز کل - صدور برگ تشخیص جدید',
        article238ObjectionDate: payload.article238ObjectionDate,
        updatedAt: nowIso,
      });

      const snapshot: TaxAssessmentSnapshot = {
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
        article238ObjectionDate: payload.article238ObjectionDate,
        recordedAt: nowIso,
      };

      const na = payload.newAssessment;
      const newAssessmentCase: TaxCase = {
        id: `case_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        businessId: source.businessId,
        fiscalYear: source.fiscalYear,
        taxType: source.taxType,
        season: source.season,
        documentType: 'برگ تشخیص',
        documentNumber: na?.documentNumber ?? '',
        issueDate: na?.issueDate ?? source.issueDate,
        notificationDate: na?.notificationDate ?? source.notificationDate,
        dueDate: na?.dueDate ?? source.dueDate,
        amountRials: na?.amountRials ?? 0,
        taxableIncomeRials: na?.taxableIncomeRials,
        article105IncentiveRials: na?.article105IncentiveRials,
        assessedTaxRials: na?.assessedTaxRials,
        taxPenaltiesRials: na?.taxPenaltiesRials,
        taxExemptionRials: na?.taxExemptionRials,
        paidTaxRials: na?.paidTaxRials,
        goodComplianceRewardRials: na?.goodComplianceRewardRials,
        taxDebtRials: na?.taxDebtRials,
        workflowStatus: 'برگ تشخیص اولیه',
        article238ObjectionDate: payload.article238ObjectionDate,
        parentCaseId: source.id,
        previousAssessment: snapshot,
        notes: na?.notes || 'برگ تشخیص جدید صادره پس از توافق ماده ۲۳۸',
        attachment: payload.uploadedAttachment,
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      onAddCase(newAssessmentCase);
      setWorkflowCase(null);
      return;
    }

    if (payload.article238Outcome === 'disagree_final') {
      issueFinalFromSource('عدم توافق - صدور برگ قطعی');
      return;
    }

    if (payload.article238Outcome === 'disagree_board') {
      onUpdateCase({
        ...source,
        workflowStatus: 'عدم توافق - ثبت اعتراض به هیأت',
        article238ObjectionDate: payload.article238ObjectionDate,
        boardObjectionDate: payload.boardObjectionDate,
        stageAttachments: appendStageAttachment(
          source.stageAttachments,
          payload.uploadedAttachment,
        ),
        updatedAt: nowIso,
      });
      setWorkflowCase(null);
    }
  };

  const renderChainsTable = (items: TaxCaseChain[]) => (
    <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-right border-collapse">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              <th className="py-3 px-4">پرونده و آخرین برگه</th>
              <th className="py-3 px-4">بدهی / مبلغ فعلی (ریال)</th>
              <th className="py-3 px-4">وضعیت پرونده</th>
              <th className="py-3 px-4">مهلت و اقدام بعدی</th>
              <th className="no-print py-3 px-4 text-left">عملیات</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
            {items.map((chain) => {
              const latest = chain.latestCase;
              const dueInfo = getDueBadgeText(
                latest.dueDate,
                alertSettings.leadDays,
              );
              const statusInfo = getWorkflowBadgeInfo(latest);
              const deletionGuard = getTaxCaseDeletionGuard(latest, cases);
              const totalAttachments = chain.nodes.reduce(
                (sum, node) =>
                  sum +
                  (node.attachment ? 1 : 0) +
                  (node.stageAttachments?.length ?? 0),
                0,
              );

              return (
                <tr
                  key={chain.id}
                  onClick={() => setTimelineChainId(chain.id)}
                  className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors cursor-pointer"
                >
                  {/* Col 1: Title + clean unboxed metadata */}
                  <td className="py-3.5 px-4">
                    <div className="flex items-center gap-2">
                      <p className="font-extrabold text-slate-900 dark:text-white">
                        {latest.documentType}
                      </p>
                      {chain.nodes.length > 1 && (
                        <span className="text-[10px] font-semibold text-teal-700 dark:text-teal-400">
                          · {toPersianDigits(chain.nodes.length)} مرحله
                        </span>
                      )}
                      {totalAttachments > 0 && (
                        <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                          · {toPersianDigits(totalAttachments)} سند
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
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

                  {/* Col 2: Current Debt */}
                  <td className="py-3.5 px-4 font-extrabold text-slate-900 dark:text-white tabular-nums whitespace-nowrap">
                    {formatRials(chain.currentDebtRials)}
                  </td>

                  {/* Col 3: Status */}
                  <td className="py-3.5 px-4 whitespace-nowrap">
                    <span
                      className={`inline-flex items-center rounded-lg border px-2.5 py-1 text-[11px] font-semibold ${statusInfo.badgeClass}`}
                    >
                      {statusInfo.label}
                    </span>
                    {latest.workflowStatus === 'ابلاغ دعوت به هیات بدوی' &&
                    latest.boardHearingDate ? (
                      <p className="text-[10px] text-amber-700 dark:text-amber-400 font-mono-num mt-1">
                        رسیدگی: {toPersianDigits(latest.boardHearingDate)}
                        {latest.boardHearingTime
                          ? ` · ساعت ${toPersianDigits(latest.boardHearingTime)}`
                          : ''}
                      </p>
                    ) : latest.workflowStatus ===
                        'ابلاغ رای هیات - اجرای قرار کارشناسی' &&
                      latest.expertName ? (
                      <p className="text-[10px] text-amber-700 dark:text-amber-400 mt-1">
                        کارشناس: {latest.expertName}
                      </p>
                    ) : latest.boardVerdictNumber ? (
                      <p className="text-[10px] text-slate-500 dark:text-slate-400 font-mono-num mt-1">
                        رای هیأت: {toPersianDigits(latest.boardVerdictNumber)}
                        {latest.boardVerdictDate
                          ? ` (${toPersianDigits(latest.boardVerdictDate)})`
                          : ''}
                      </p>
                    ) : (
                      (latest.article238ObjectionDate ||
                        latest.boardObjectionDate) && (
                        <p className="text-[10px] text-slate-500 dark:text-slate-400 font-mono-num mt-1">
                          {latest.boardObjectionDate
                            ? `ثبت هیأت: ${toPersianDigits(latest.boardObjectionDate)}`
                            : `اعتراض ۲۳۸: ${toPersianDigits(latest.article238ObjectionDate!)}`}
                        </p>
                      )
                    )}
                  </td>

                  {/* Col 4: Deadline + Next Action */}
                  <td
                    className="py-3.5 px-4 whitespace-nowrap"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <p className="font-mono-num text-slate-800 dark:text-slate-200 font-semibold">
                      {toPersianDigits(latest.dueDate)}
                    </p>
                    <p className={`text-[11px] mt-0.5 ${dueInfo.className}`}>
                      {dueInfo.label}
                    </p>
                    {latest.documentType === 'برگ تشخیص' && (
                      <button
                        type="button"
                        onClick={() => setWorkflowCase(latest)}
                        className="no-print mt-1 inline-flex items-center gap-1 text-[11px] font-bold text-teal-700 dark:text-teal-400 hover:underline"
                      >
                        <ArrowLeftRight className="w-3 h-3" />
                        <span>
                          {latest.workflowStatus ===
                            'عدم توافق - ثبت اعتراض به هیأت' ||
                          latest.workflowStatus === 'ابلاغ دعوت به هیات بدوی' ||
                          latest.workflowStatus ===
                            'ابلاغ رای هیات - اجرای قرار کارشناسی' ||
                          latest.workflowStatus ===
                            'رای هیات بدوی - تایید عینی برگ تشخیص'
                            ? 'ثبت ابلاغ / رای هیأت'
                            : 'تعیین وضعیت / اقدام'}
                        </span>
                      </button>
                    )}
                  </td>

                  {/* Col 5: Clean Actions */}
                  <td
                    className="no-print py-3.5 px-4 text-left whitespace-nowrap"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {deletionGuard.allowed &&
                    chain.nodes.length === 1 &&
                    confirmDeleteCaseId === latest.id ? (
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteCase(latest.id);
                            setConfirmDeleteCaseId(null);
                          }}
                          className="px-2.5 py-1 rounded-lg bg-rose-600 text-white text-[11px] font-semibold"
                        >
                          حذف
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteCaseId(null)}
                          className="px-2 py-1 rounded-lg border border-slate-300 dark:border-slate-700 text-[11px]"
                        >
                          لغو
                        </button>
                      </div>
                    ) : (
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setTimelineChainId(chain.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          <History className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" />
                          <span>خط زمانی</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleOpenEditCase(latest, true)}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
                          aria-label="ویرایش آخرین برگه"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        {deletionGuard.allowed && chain.nodes.length === 1 ? (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteCaseId(latest.id)}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                            aria-label="حذف پرونده"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        ) : (
                          <span
                            title={
                              chain.nodes.length > 1
                                ? 'برای حذف آخرین مرحله، وارد خط زمانی پرونده شوید'
                                : deletionGuard.reason
                            }
                            className="p-1.5 rounded-lg text-slate-400 dark:text-slate-500 cursor-not-allowed inline-flex items-center"
                          >
                            <Lock className="w-3.5 h-3.5" />
                          </span>
                        )}
                      </div>
                    )}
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
    },
    {
      id: 'reports',
      label: 'گزارش‌ها و نمودارها',
      icon: <BarChart3 className="w-4 h-4 shrink-0" />,
    },
  ];

  const renderYearFilterControls = () => (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-xs font-bold text-slate-600 dark:text-slate-300 ml-1">
        سال مالی:
      </span>
      <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
        <button
          type="button"
          onClick={() => setFilterYear(null)}
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
            filterYear === null
              ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          همه سال‌ها
        </button>
        {populatedYears.slice(0, 6).map((yr) => (
          <button
            key={yr}
            type="button"
            onClick={() => setFilterYear(yr)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold font-mono-num transition-colors whitespace-nowrap ${
              filterYear === yr
                ? 'bg-white dark:bg-slate-800 text-teal-700 dark:text-teal-400 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {toPersianDigits(yr)}
          </button>
        ))}
      </div>
      {populatedYears.length > 6 && (
        <div className="w-36">
          <FiscalYearCombobox
            compact
            value={filterYear}
            onChange={(yr) => setFilterYear(yr)}
            includeAllOption
            allLabel="سایر سال‌ها"
            onSelectAll={() => setFilterYear(null)}
          />
        </div>
      )}
    </div>
  );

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
        {/* Right-Aligned Vertical Sidebar */}
        <aside
          aria-label="منوی عمودی کارپوشه"
          className="no-print w-full md:w-[228px] lg:w-[258px] xl:w-[276px] shrink-0 md:sticky md:top-20 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-4"
        >
          {/* Active Business Identity & Quick Switcher */}
          <div className="space-y-3">
            <div className="flex items-start gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-teal-50 dark:bg-teal-950/50 border border-teal-200 dark:border-teal-800 flex items-center justify-center shrink-0">
                {business.entityType === 'حقوقی' ? (
                  <Building2 className="w-5 h-5 text-teal-700 dark:text-teal-400" />
                ) : (
                  <UserCheck className="w-5 h-5 text-teal-700 dark:text-teal-400" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-semibold text-teal-700 dark:text-teal-400">
                  شخص {business.entityType} · {business.city || 'تهران'}
                </p>
                <h2 className="text-sm font-extrabold text-slate-900 dark:text-white truncate mt-0.5">
                  {business.name}
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono-num mt-0.5">
                  {business.entityType === 'حقوقی' ? 'شناسه ملی' : 'کد ملی'}:{' '}
                  {toPersianDigits(business.nationalId)}
                </p>
              </div>
            </div>

            {allBusinesses.length > 1 && (
              <select
                aria-label="تغییر سریع کسب‌وکار"
                value={business.id}
                onChange={(e) => {
                  setFilterTaxType('all');
                  setFilterYear(null);
                  onSwitchBusiness(e.target.value);
                }}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-teal-600 min-h-[38px]"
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
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors min-h-[38px] text-center whitespace-nowrap"
            >
              بازگشت به لیست کسب‌وکارها
            </button>
          </div>

          <div className="border-t border-slate-100 dark:border-slate-800" />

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
                  className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-xs transition-colors min-h-[42px] text-right ${
                    isActive
                      ? 'bg-teal-50 dark:bg-teal-950/50 text-teal-800 dark:text-teal-300 border border-teal-200 dark:border-teal-800/80 font-bold'
                      : 'text-slate-700 dark:text-slate-300 border border-transparent hover:bg-slate-50 dark:hover:bg-slate-800/70 font-medium'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={
                        isActive
                          ? 'text-teal-700 dark:text-teal-400'
                          : 'text-slate-400 dark:text-slate-500'
                      }
                    >
                      {item.icon}
                    </span>
                    <span className="truncate whitespace-nowrap">
                      {item.label}
                    </span>
                  </span>
                  {item.meta && (
                    <span
                      className={`text-[11px] tabular-nums shrink-0 ${
                        item.metaUrgent
                          ? 'font-bold text-amber-600 dark:text-amber-400'
                          : isActive
                            ? 'font-bold text-teal-700 dark:text-teal-400'
                            : 'text-slate-400 dark:text-slate-500'
                      }`}
                    >
                      {item.meta}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <div className="border-t border-slate-100 dark:border-slate-800 pt-3">
            <button
              type="button"
              onClick={() => handleOpenNewCase()}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white text-xs font-semibold transition-colors min-h-[42px] whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>ثبت پرونده مالیاتی جدید</span>
            </button>
          </div>
        </aside>

        {/* Main Content Viewport */}
        <div className="flex-1 min-w-0 w-full space-y-5">
          {/* Active Section Header Strip */}
          <div className="no-print rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white truncate">
                {sectionHeaderInfo[activeTab].title}
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                {sectionHeaderInfo[activeTab].subtitle}
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {activeTab === 'dashboard' && chains.length > 0 && (
                <button
                  type="button"
                  onClick={() => onChangeTab('cases')}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap min-h-[38px]"
                >
                  <List className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" />
                  <span>مشاهده لیست کامل داده‌ها</span>
                </button>
              )}
              {activeTab === 'cases' && chains.length > 0 && (
                <button
                  type="button"
                  onClick={() => exportCasesToExcelCsv(business, filteredCases)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap min-h-[38px]"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" />
                  <span>خروجی اکسل</span>
                </button>
              )}
            </div>
          </div>

          {/* VIEW 1: Executive Dashboard Overview (Separated from Data Table) */}
          {activeTab === 'dashboard' && (
            <div className="space-y-5">
              {/* Executive Summary Strip (4 clean metrics, deduplicated across chains) */}
              <div className="grid grid-cols-2 xl:grid-cols-4 gap-3.5">
                <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    پرونده‌های جاری (نیازمند پیگیری)
                  </p>
                  <p className="mt-1.5 text-2xl font-extrabold text-slate-900 dark:text-white tabular-nums">
                    {toPersianDigits(kpis.activeCount)}
                  </p>
                  <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                    از مجموع {toPersianDigits(kpis.totalChainsCount)} پرونده ·{' '}
                    <span
                      className={
                        kpis.urgentCount > 0
                          ? 'font-bold text-amber-600 dark:text-amber-400'
                          : ''
                      }
                    >
                      {toPersianDigits(kpis.urgentCount)} مورد فوری
                    </span>
                  </p>
                </div>

                <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    کل بدهی مالیاتی جاری و قطعی
                  </p>
                  <p className="mt-1.5 text-base sm:text-lg font-extrabold text-slate-900 dark:text-white tabular-nums truncate">
                    {formatRials(kpis.totalLiabilityDebt)}
                  </p>
                  <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                    بر اساس آخرین مرحله هر پرونده
                  </p>
                </div>

                <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    مبالغ در حال اعتراض (۲۳۸ / هیأت)
                  </p>
                  <p className="mt-1.5 text-base sm:text-lg font-extrabold text-amber-700 dark:text-amber-400 tabular-nums truncate">
                    {formatRials(kpis.disputeDebt)}
                  </p>
                  <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                    {toPersianDigits(kpis.disputeCount)} پرونده در جریان رسیدگی
                  </p>
                </div>

                <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    نزدیک‌ترین سررسید اقدام
                  </p>
                  {kpis.nearest ? (
                    <>
                      <p className="mt-1.5 text-base sm:text-lg font-extrabold text-rose-700 dark:text-rose-400 tabular-nums truncate">
                        {kpis.nearest.daysLeft < 0
                          ? `${toPersianDigits(Math.abs(kpis.nearest.daysLeft))} روز تاخیر`
                          : kpis.nearest.daysLeft === 0
                            ? 'امروز آخرین مهلت'
                            : `${toPersianDigits(kpis.nearest.daysLeft)} روز مانده`}
                      </p>
                      <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {kpis.nearest.taxCase.documentType} ·{' '}
                        {kpis.nearest.taxCase.taxType}
                      </p>
                    </>
                  ) : (
                    <>
                      <p className="mt-1.5 text-base font-bold text-teal-700 dark:text-teal-400">
                        بدون سررسید فوری
                      </p>
                      <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                        همه مهلت‌ها در وضعیت عادی هستند
                      </p>
                    </>
                  )}
                </div>
              </div>

              {/* Action-First Urgent Queue Strip (نیازمند اقدام فوری) */}
              {upcomingAlerts.length > 0 && (
                <section className="no-print rounded-2xl border border-amber-300 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/20 p-4 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                      <h2 className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white">
                        کارتابل اقدام فوری (
                        {toPersianDigits(upcomingAlerts.length)} پرونده)
                      </h2>
                    </div>

                    <button
                      type="button"
                      onClick={() => onChangeTab('calendar')}
                      className="text-xs font-semibold text-amber-900 dark:text-amber-300 hover:underline whitespace-nowrap"
                    >
                      مشاهده تقویم و همه هشدارها ←
                    </button>
                  </div>

                  <div className="divide-y divide-amber-200/70 dark:divide-amber-900/50 rounded-xl bg-white/90 dark:bg-slate-900/80 border border-amber-200/80 dark:border-amber-900/60">
                    {upcomingAlerts
                      .slice(0, 4)
                      .map(({chain, taxCase, daysLeft}) => (
                        <div
                          key={taxCase.id}
                          className="px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs"
                        >
                          <div className="min-w-0">
                            <p className="font-bold text-slate-900 dark:text-white truncate">
                              {taxCase.documentType} · {taxCase.taxType}
                              {taxCase.season ? ` (${taxCase.season})` : ''} ·
                              سال{' '}
                              <span className="font-mono-num">
                                {toPersianDigits(taxCase.fiscalYear)}
                              </span>
                            </p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                              سررسید: {toPersianDigits(taxCase.dueDate)} ·{' '}
                              <span
                                className={
                                  daysLeft <= 0
                                    ? 'text-rose-600 dark:text-rose-400 font-bold'
                                    : 'text-amber-700 dark:text-amber-400 font-bold'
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
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            {taxCase.documentType === 'برگ تشخیص' && (
                              <button
                                type="button"
                                onClick={() => setWorkflowCase(taxCase)}
                                className="inline-flex items-center gap-1 rounded-lg bg-teal-700 hover:bg-teal-800 text-white px-2.5 py-1.5 text-[11px] font-semibold transition-colors whitespace-nowrap"
                              >
                                <ArrowLeftRight className="w-3 h-3" />
                                <span>تعیین وضعیت</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setTimelineChainId(chain.id)}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
                            >
                              <History className="w-3 h-3" />
                              <span>خط زمانی</span>
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                onSendDeadlineSms(taxCase, daysLeft)
                              }
                              className="inline-flex items-center gap-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white px-2.5 py-1.5 text-[11px] font-semibold transition-colors whitespace-nowrap"
                            >
                              <MessageSquare className="w-3 h-3" />
                              <span>پیامک</span>
                            </button>
                          </div>
                        </div>
                      ))}
                  </div>
                </section>
              )}

              {/* Tax Types Summary Grid OR Empty State */}
              {cases.length === 0 ? (
                <div className="rounded-3xl bg-white dark:bg-slate-900 border border-dashed border-slate-300 dark:border-slate-700 py-14 px-6 text-center">
                  <FolderPlus className="w-12 h-12 mx-auto text-slate-300 dark:text-slate-600" />
                  <h2 className="mt-4 text-lg font-bold text-slate-900 dark:text-white">
                    داشبورد مالیاتی این کسب‌وکار خالی است
                  </h2>
                  <p className="mt-2 text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto leading-relaxed">
                    اولین پرونده یا برگ مالیاتی ({business.name}) را ثبت کنید تا
                    وضعیت بدهی، مهلت‌ها و کارپوشه‌های مالیاتی به‌صورت خودکار
                    نمایش داده شوند.
                  </p>
                  <button
                    type="button"
                    onClick={() => handleOpenNewCase()}
                    className="mt-6 inline-flex items-center gap-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white px-5 py-3 text-sm font-semibold min-h-[46px]"
                  >
                    <Plus className="w-4 h-4" />
                    <span>ثبت اولین پرونده مالیاتی</span>
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="no-print rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3.5 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
                        خلاصه وضعیت به تفکیک نوع مالیات
                      </h2>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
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
                          className={`group rounded-2xl bg-white dark:bg-slate-900 border p-5 flex flex-col justify-between gap-4 transition-colors cursor-pointer ${
                            hasItems
                              ? 'border-slate-200 dark:border-slate-800 hover:border-teal-500/70'
                              : 'border-slate-200/70 dark:border-slate-800/70 opacity-85 hover:opacity-100 hover:border-slate-300 dark:hover:border-slate-700'
                          }`}
                        >
                          <div className="space-y-2">
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex items-center gap-2.5 min-w-0">
                                <div
                                  className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${
                                    hasItems
                                      ? 'bg-teal-50 dark:bg-teal-950/50 border-teal-200 dark:border-teal-800 text-teal-700 dark:text-teal-400'
                                      : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-400'
                                  }`}
                                >
                                  <FolderOpen className="w-4 h-4" />
                                </div>
                                <div className="min-w-0">
                                  <h3 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white truncate">
                                    {item.taxType}
                                  </h3>
                                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                                    {hasItems ? (
                                      <>
                                        <span className="font-semibold text-slate-700 dark:text-slate-300">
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
                                            <span className="font-bold text-amber-600 dark:text-amber-400">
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
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:border-teal-600 hover:text-teal-700 dark:hover:text-teal-400 transition-colors shrink-0"
                              >
                                <Plus className="w-3 h-3" />
                                <span>ثبت</span>
                              </button>
                            </div>
                          </div>

                          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 text-xs">
                            <div className="min-w-0">
                              <p className="text-[10px] text-slate-500 dark:text-slate-400">
                                {item.taxType === 'مالیات بر ارزش افزوده' &&
                                item.refundTotal > 0 &&
                                item.totalDebt === 0
                                  ? 'جمع مطالبات استرداد'
                                  : 'جمع بدهی فعلی'}
                              </p>
                              <p className="mt-0.5 font-extrabold text-slate-900 dark:text-white tabular-nums truncate">
                                {item.totalDebt > 0
                                  ? formatRials(item.totalDebt)
                                  : item.refundTotal > 0
                                    ? formatRials(item.refundTotal)
                                    : '۰ ریال'}
                              </p>
                            </div>

                            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-teal-700 dark:text-teal-400 group-hover:translate-x-[-2px] transition-transform shrink-0">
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
                <div className="rounded-3xl bg-white dark:bg-slate-900 border border-dashed border-slate-300 dark:border-slate-700 py-16 px-6 text-center">
                  <FolderPlus className="w-12 h-12 mx-auto text-slate-300 dark:text-slate-600" />
                  <h2 className="mt-4 text-lg font-bold text-slate-900 dark:text-white">
                    هنوز پرونده یا برگه مالیاتی ثبت نشده است
                  </h2>
                  <p className="mt-2 text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto leading-relaxed">
                    برای مشاهده فهرست داده‌ها و پیگیری مراحل قانونی، اولین پرونده
                    مالیاتی خود را ثبت کنید.
                  </p>
                  <button
                    type="button"
                    onClick={() => handleOpenNewCase()}
                    className="mt-6 inline-flex items-center gap-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white px-5 py-3 text-sm font-semibold min-h-[46px]"
                  >
                    <Plus className="w-4 h-4" />
                    <span>ثبت اولین پرونده مالیاتی</span>
                  </button>
                </div>
              ) : (
                <>
                  {/* Dedicated Data Filter Toolbar */}
                  <div className="no-print rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      {renderYearFilterControls()}

                      {/* Bucket Segmented Control: جاری vs بایگانی vs همه */}
                      <div className="flex flex-wrap items-center gap-2">
                        <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                          <button
                            type="button"
                            onClick={() => setCaseBucket('active')}
                            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                              caseBucket === 'active'
                                ? 'bg-white dark:bg-slate-800 text-teal-800 dark:text-teal-300 shadow-sm'
                                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                            }`}
                          >
                            جاری ({toPersianDigits(bucketCounts.active)})
                          </button>
                          <button
                            type="button"
                            onClick={() => setCaseBucket('archived')}
                            className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                              caseBucket === 'archived'
                                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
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
                            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                              caseBucket === 'all'
                                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                            }`}
                          >
                            همه ({toPersianDigits(bucketCounts.all)})
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleOpenNewCase()}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap min-h-[38px]"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>ثبت جدید</span>
                        </button>
                      </div>
                    </div>

                    {/* Search + TaxType + DocType Filter Row */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
                      <div className="relative">
                        <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="text"
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          placeholder="جستجو در شماره برگه، کارشناس یا توضیحات..."
                          className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 pr-9 pl-3 py-1.5 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-600 min-h-[38px]"
                        />
                      </div>

                      <select
                        value={filterTaxType}
                        onChange={(e) =>
                          setFilterTaxType(e.target.value as TaxType | 'all')
                        }
                        className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs text-slate-900 dark:text-white min-h-[38px]"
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
                          className="flex-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs text-slate-900 dark:text-white min-h-[38px]"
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
                          filterTaxType !== 'all') && (
                          <button
                            type="button"
                            onClick={resetFilters}
                            className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 min-h-[38px] whitespace-nowrap"
                          >
                            پاک‌کردن
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Chains Table or Empty State */}
                  {visibleChains.length === 0 ? (
                    <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 py-12 px-6 text-center space-y-3">
                      <p className="text-sm font-bold text-slate-800 dark:text-slate-200">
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
                              className="rounded-xl border border-teal-300 dark:border-teal-800 bg-teal-50/70 dark:bg-teal-950/30 px-4 py-2 text-xs font-semibold text-teal-800 dark:text-teal-300"
                            >
                              مشاهده قطعی و بایگانی (
                              {toPersianDigits(bucketCounts.archived)})
                            </button>
                          )}
                        <button
                          type="button"
                          onClick={resetFilters}
                          className="text-xs font-semibold text-slate-600 dark:text-slate-300 hover:underline px-3 py-2"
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
                  onSelectCase={handleOpenEditCase}
                />
              </div>

              <div className="xl:col-span-5 space-y-5">
            {/* Alert Settings Card */}
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  تنظیمات هشدار پیامکی
                </h3>
                <BellRing className="w-5 h-5 text-amber-600 dark:text-amber-400" />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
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
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white"
                >
                  <option value={14}>۱۴ روز قبل از سررسید</option>
                  <option value={7}>۷ روز قبل از سررسید</option>
                  <option value={3}>۳ روز قبل از سررسید</option>
                  <option value={0}>روز آخر (روز سررسید)</option>
                </select>
              </div>
            </div>

            {/* Approaching Deadlines List */}
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                لیست امور نزدیک به موعد مقرر
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {alertSettings.leadDays === 0
                  ? 'پرونده‌های دارای سررسید امروز (روز آخر) یا معوق'
                  : `پرونده‌های ثبت‌شده در بازه ${toPersianDigits(alertSettings.leadDays)} روز آینده`}
              </p>

              {upcomingCalendarAlerts.length === 0 ? (
                <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
                  در حال حاضر پرونده نزدیک به موعد یا معوقی برای این کسب‌وکار ثبت نشده است.
                </div>
              ) : (
                <div className="mt-4 space-y-3">
                  {upcomingCalendarAlerts.map(({taxCase, daysLeft}) => (
                    <div
                      key={taxCase.id}
                      className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-xs font-bold text-slate-900 dark:text-white">
                            {taxCase.documentType} · {taxCase.taxType}
                            {taxCase.season ? ` (فصل ${taxCase.season})` : ''}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono-num mt-0.5">
                            سال {toPersianDigits(taxCase.fiscalYear)} · سررسید{' '}
                            {toPersianDigits(taxCase.dueDate)}
                          </p>
                        </div>
                        <span
                          className={`text-xs font-bold tabular-nums ${
                            daysLeft <= 0
                              ? 'text-rose-600 dark:text-rose-400'
                              : 'text-amber-600 dark:text-amber-400'
                          }`}
                        >
                          {daysLeft < 0
                            ? `${toPersianDigits(Math.abs(daysLeft))} روز تاخیر`
                            : daysLeft === 0
                              ? 'امروز'
                              : `${toPersianDigits(daysLeft)} روز مانده`}
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                        <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 tabular-nums">
                          {formatRials(taxCase.amountRials)}
                        </span>
                        <button
                          type="button"
                          onClick={() => onSendDeadlineSms(taxCase, daysLeft)}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 hover:bg-teal-700 dark:bg-slate-800 dark:hover:bg-teal-600 text-white px-3 py-1.5 text-[11px] font-semibold transition-colors"
                        >
                          <MessageSquare className="w-3.5 h-3.5" />
                          <span>ارسال پیامک هشدار</span>
                        </button>
                      </div>
                    </div>
                  ))}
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
          <div className="no-print rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                گزارش‌ساز و خروجی‌های رسمی
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                فیلترهای زیر روی جدول گزارش، فایل اکسل و نسخه چاپی اعمال می‌شوند ({toPersianDigits(filteredCases.length)} رکورد).
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                disabled={filteredCases.length === 0}
                onClick={() => exportCasesToExcelCsv(business, filteredCases)}
                className="inline-flex items-center gap-2 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-50 text-white px-4 py-2.5 text-xs font-semibold transition-colors min-h-[42px]"
              >
                <FileSpreadsheet className="w-4 h-4" />
                <span>خروجی اکسل (CSV)</span>
              </button>
              <button
                type="button"
                disabled={filteredCases.length === 0}
                onClick={() => window.print()}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 text-slate-800 dark:text-slate-200 px-4 py-2.5 text-xs font-semibold transition-colors min-h-[42px]"
              >
                <Printer className="w-4 h-4" />
                <span>چاپ گزارش رسمی</span>
              </button>
            </div>
          </div>

          {/* Filters inside Reports */}
          <div className="no-print rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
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
              <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
                نوع مالیات
              </label>
              <select
                value={filterTaxType}
                onChange={(e) =>
                  setFilterTaxType(e.target.value as TaxType | 'all')
                }
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-white min-h-[44px]"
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
              <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
                نوع اوراق
              </label>
              <select
                value={filterDocType}
                onChange={(e) =>
                  setFilterDocType(e.target.value as TaxDocumentType | 'all')
                }
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-white min-h-[44px]"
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
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden print-break-inside-avoid">
              <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <FileText className="w-4 h-4 text-teal-700 dark:text-teal-400" />
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    جدول تفصیلی گزارش مالیاتی
                  </h3>
                </div>
                <span className="text-xs font-bold text-slate-700 dark:text-slate-300 tabular-nums">
                  جمع کل:{' '}
                  {formatRials(
                    filteredCases.reduce(
                      (acc, cur) => acc + (cur.amountRials || 0),
                      0,
                    ),
                  )}
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-right border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 text-[11px] font-semibold text-slate-500">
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
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {filteredCases.map((item) => {
                      const statusInfo = getWorkflowBadgeInfo(item);
                      const primaryDebt = item.taxDebtRials ?? item.amountRials;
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
                            {item.documentType}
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
                            {toPersianDigits(item.dueDate)}
                          </td>
                          <td className="py-3 px-4 font-bold tabular-nums">
                            {formatRials(primaryDebt)}
                          </td>
                          <td className="py-3 px-4">
                            <p className="font-semibold text-slate-800 dark:text-slate-200">
                              {statusInfo.label}
                            </p>
                            {item.article238ObjectionDate && (
                              <p className="text-[10px] text-slate-500 font-mono-num mt-0.5">
                                اعتراض ۲۳۸: {toPersianDigits(item.article238ObjectionDate)}
                              </p>
                            )}
                            {item.boardObjectionDate && (
                              <p className="text-[10px] text-rose-600 font-mono-num mt-0.5">
                                ثبت هیأت: {toPersianDigits(item.boardObjectionDate)}
                              </p>
                            )}
                            {item.boardHearingDate && (
                              <p className="text-[10px] text-amber-700 font-mono-num mt-0.5">
                                رسیدگی هیأت: {toPersianDigits(item.boardHearingDate)}
                                {item.boardHearingTime
                                  ? ` (${toPersianDigits(item.boardHearingTime)})`
                                  : ''}
                              </p>
                            )}
                            {item.expertName && (
                              <p className="text-[10px] text-amber-700 mt-0.5">
                                کارشناس: {item.expertName}
                              </p>
                            )}
                            {item.boardVerdictNumber && (
                              <p className="text-[10px] text-teal-700 font-mono-num mt-0.5">
                                رای هیأت: {toPersianDigits(item.boardVerdictNumber)}
                              </p>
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
        className="no-print md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 grid grid-cols-4 h-14"
      >
        <button
          type="button"
          onClick={() => onChangeTab('dashboard')}
          className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
            activeTab === 'dashboard'
              ? 'text-teal-700 dark:text-teal-400 font-bold'
              : 'text-slate-500 dark:text-slate-400'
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
              ? 'text-teal-700 dark:text-teal-400 font-bold'
              : 'text-slate-500 dark:text-slate-400'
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
              ? 'text-teal-700 dark:text-teal-400 font-bold'
              : 'text-slate-500 dark:text-slate-400'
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
              ? 'text-teal-700 dark:text-teal-400 font-bold'
              : 'text-slate-500 dark:text-slate-400'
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
          onSave={(savedCase) => {
            if (editingCase) {
              onUpdateCase(savedCase);
            } else {
              onAddCase(savedCase);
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
          chain={activeTimelineChain}
          allCases={cases}
          leadDays={alertSettings.leadDays}
          onClose={() => setTimelineChainId(null)}
          onOpenWorkflow={(tc) => setWorkflowCase(tc)}
          onEditCase={(tc) => handleOpenEditCase(tc, true)}
          onDeleteCase={onDeleteCase}
          onPreviewAttachment={(att) => setPreviewAttachment(att)}
        />
      )}

      {workflowCase && (
        <CaseWorkflowModal
          businessName={business.name}
          taxCase={workflowCase}
          onClose={() => setWorkflowCase(null)}
          onSubmit={handleWorkflowSubmit}
        />
      )}

      <AttachmentPreviewModal
        meta={previewAttachment}
        onClose={() => setPreviewAttachment(null)}
      />
    </div>
  );
};
