import React, {useMemo, useState} from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  BarChart3,
  BellRing,
  Building2,
  CalendarDays,
  Edit3,
  FileSpreadsheet,
  FileText,
  FolderPlus,
  LayoutDashboard,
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

type DashboardTab = 'cases' | 'calendar' | 'reports';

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
  const [previewAttachment, setPreviewAttachment] =
    useState<AttachmentMeta | null>(null);
  const [confirmDeleteCaseId, setConfirmDeleteCaseId] = useState<string | null>(
    null,
  );

  // Filters (shared across Cases & Reports)
  const [filterYear, setFilterYear] = useState<number | null>(null);
  const [filterTaxType, setFilterTaxType] = useState<TaxType | 'all'>('all');
  const [filterDocType, setFilterDocType] = useState<TaxDocumentType | 'all'>(
    'all',
  );
  const [searchQuery, setSearchQuery] = useState('');

  const filteredCases = useMemo(() => {
    const q = toEnglishDigits(searchQuery).trim().toLowerCase();
    return cases.filter((c) => {
      if (filterYear !== null && c.fiscalYear !== filterYear) return false;
      if (filterTaxType !== 'all' && c.taxType !== filterTaxType) return false;
      if (filterDocType !== 'all' && c.documentType !== filterDocType)
        return false;
      if (q) {
        const hay = `${toEnglishDigits(c.fiscalYear)} ${c.taxType} ${c.season || ''} ${c.documentType} ${c.documentNumber} ${c.notes}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [cases, filterYear, filterTaxType, filterDocType, searchQuery]);

  const upcomingAlerts = useMemo(() => {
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

  const kpis = useMemo(() => {
    const totalAmount = cases.reduce(
      (sum, c) => sum + (c.amountRials || 0),
      0,
    );
    const refundAmount = cases
      .filter((c) => c.documentType === 'برگ استرداد')
      .reduce((sum, c) => sum + (c.amountRials || 0), 0);
    const withAttachments = cases.filter((c) => !!c.attachment).length;
    return {
      totalCount: cases.length,
      urgentCount: upcomingAlerts.length,
      totalAmount,
      refundAmount,
      withAttachments,
    };
  }, [cases, upcomingAlerts.length]);

  const resetFilters = () => {
    setFilterYear(null);
    setFilterTaxType('all');
    setFilterDocType('all');
    setSearchQuery('');
  };

  const handleOpenNewCase = () => {
    setEditingCase(null);
    setDraftTemplate(null);
    setFormInitialEditMode(true);
    setFormModalOpen(true);
  };

  const handleOpenEditCase = (item: TaxCase, editImmediately = true) => {
    setDraftTemplate(null);
    setEditingCase(item);
    setFormInitialEditMode(editImmediately);
    setFormModalOpen(true);
  };

  const getWorkflowBadgeInfo = (item: TaxCase) => {
    const status =
      item.workflowStatus ||
      (item.documentType === 'برگ تشخیص'
        ? 'برگ تشخیص اولیه'
        : item.documentType === 'برگ قطعی'
          ? 'برگ قطعی صادره'
          : 'ثبت‌شده');

    if (status === 'عدم توافق - ثبت اعتراض به هیأت') {
      return {
        label: status,
        badgeClass:
          'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-900',
      };
    }
    if (status === 'اعتراض ماده ۲۳۸ ق.م.م') {
      return {
        label: status,
        badgeClass:
          'bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-900',
      };
    }
    if (
      status === 'قبول برگ تشخیص و صدور برگ قطعی' ||
      status === 'توافق ممیز کل - صدور برگ تشخیص جدید' ||
      status === 'عدم توافق - صدور برگ قطعی' ||
      status === 'برگ قطعی صادره'
    ) {
      return {
        label: status,
        badgeClass:
          'bg-teal-50 dark:bg-teal-950/40 text-teal-800 dark:text-teal-300 border-teal-200 dark:border-teal-900',
      };
    }
    return {
      label: status,
      badgeClass:
        'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700',
    };
  };

  const handleWorkflowSubmit = (payload: WorkflowSubmissionPayload) => {
    if (!workflowCase) return;
    const source = workflowCase;
    const nowIso = new Date().toISOString();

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
        parentCaseId: source.id,
        notes: source.notes
          ? `${source.notes} (صادره از برگ تشخیص)`
          : 'صادره از برگ تشخیص',
        attachment: source.attachment,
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

    if (payload.article238Outcome === 'pending_238') {
      onUpdateCase({
        ...source,
        workflowStatus: 'اعتراض ماده ۲۳۸ ق.م.م',
        article238ObjectionDate: payload.article238ObjectionDate,
        boardObjectionDate: undefined,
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
        updatedAt: nowIso,
      });
      setWorkflowCase(null);
    }
  };

  const getDueBadgeText = (item: TaxCase) => {
    const days = daysUntilJalaliDate(item.dueDate);
    if (days === null) {
      return {label: '—', className: 'text-slate-600'};
    }
    if (days < 0) {
      return {
        label: `گذشته از موعد (${toPersianDigits(Math.abs(days))} روز تاخیر)`,
        className: 'text-rose-600 dark:text-rose-400 font-bold',
      };
    }
    if (days === 0) {
      return {
        label: 'امروز سررسید است',
        className: 'text-rose-600 dark:text-rose-400 font-bold',
      };
    }
    if (days <= alertSettings.leadDays) {
      return {
        label: `${toPersianDigits(days)} روز تا سررسید`,
        className: 'text-amber-600 dark:text-amber-400 font-bold',
      };
    }
    return {
      label: `${toPersianDigits(days)} روز باقیمانده`,
      className: 'text-slate-600 dark:text-slate-400',
    };
  };

  return (
    <div className="space-y-6 pb-20 md:pb-8">
      {/* Business Context Header & Switcher */}
      <div className="no-print rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start sm:items-center gap-3.5 min-w-0">
          <div className="w-11 h-11 rounded-2xl bg-teal-50 dark:bg-teal-950/50 border border-teal-200 dark:border-teal-800 flex items-center justify-center shrink-0">
            {business.entityType === 'حقوقی' ? (
              <Building2 className="w-5 h-5 text-teal-700 dark:text-teal-400" />
            ) : (
              <UserCheck className="w-5 h-5 text-teal-700 dark:text-teal-400" />
            )}
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span className="font-semibold text-teal-700 dark:text-teal-400">
                شخص {business.entityType}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-num">
                {business.entityType === 'حقوقی' ? 'شناسه ملی' : 'کد ملی'}:{' '}
                {toPersianDigits(business.nationalId)}
              </span>
              <span aria-hidden="true">·</span>
              <span>{business.city || 'تهران'}</span>
            </div>
            <h1 className="mt-1 text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white truncate">
              داشبورد مالیاتی: {business.name}
            </h1>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {allBusinesses.length > 1 && (
            <select
              aria-label="تغییر سریع کسب‌وکار"
              value={business.id}
              onChange={(e) => onSwitchBusiness(e.target.value)}
              className="rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-teal-600 min-h-[42px]"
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
            className="px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors min-h-[42px] whitespace-nowrap"
          >
            لیست کسب‌وکارها
          </button>

          <button
            type="button"
            onClick={handleOpenNewCase}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white text-xs sm:text-sm font-semibold transition-colors min-h-[42px] whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>ثبت پرونده مالیاتی</span>
          </button>
        </div>
      </div>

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

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            کل پرونده‌های ثبت‌شده
          </p>
          <p className="mt-2 text-2xl font-extrabold text-slate-900 dark:text-white tabular-nums">
            {toPersianDigits(kpis.totalCount)}
          </p>
          <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
            {toPersianDigits(kpis.withAttachments)} پرونده دارای پیوست
          </p>
        </div>

        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            هشدارهای نزدیک به سررسید
          </p>
          <p
            className={`mt-2 text-2xl font-extrabold tabular-nums ${
              kpis.urgentCount > 0
                ? 'text-amber-600 dark:text-amber-400'
                : 'text-slate-900 dark:text-white'
            }`}
          >
            {toPersianDigits(kpis.urgentCount)}
          </p>
          <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            در بازه {toPersianDigits(alertSettings.leadDays)} روز آینده یا معوق
          </p>
        </div>

        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            جمع کل مبالغ پرونده‌ها
          </p>
          <p className="mt-2 text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white tabular-nums truncate">
            {formatRials(kpis.totalAmount)}
          </p>
          <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            مجموع اوراق ثبت‌شده
          </p>
        </div>

        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            جمع برگه‌های استرداد
          </p>
          <p className="mt-2 text-lg sm:text-xl font-extrabold text-teal-700 dark:text-teal-400 tabular-nums truncate">
            {formatRials(kpis.refundAmount)}
          </p>
          <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            مطالبات استرداد ثبت‌شده
          </p>
        </div>
      </div>

      {/* Urgent Deadline Alert Strip */}
      {upcomingAlerts.length > 0 && activeTab !== 'calendar' && (
        <div className="no-print rounded-2xl border border-amber-300 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/25 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <div>
              <p className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                {toPersianDigits(upcomingAlerts.length)} پرونده نزدیک به موعد مقرر یا نیازمند اقدام فوری است
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                نزدیک‌ترین مورد: {upcomingAlerts[0].taxCase.documentType}{' '}
                {upcomingAlerts[0].taxCase.taxType} (سررسید{' '}
                <span className="font-mono-num">
                  {toPersianDigits(upcomingAlerts[0].taxCase.dueDate)}
                </span>
                )
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() =>
                onSendDeadlineSms(
                  upcomingAlerts[0].taxCase,
                  upcomingAlerts[0].daysLeft,
                )
              }
              className="px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold transition-colors whitespace-nowrap"
            >
              ارسال پیامک یادآور
            </button>
            <button
              type="button"
              onClick={() => onChangeTab('calendar')}
              className="px-3.5 py-2 rounded-xl border border-amber-400 dark:border-amber-700 text-xs font-semibold text-amber-900 dark:text-amber-200 hover:bg-amber-100/60 dark:hover:bg-amber-900/30 whitespace-nowrap"
            >
              مشاهده تقویم و هشدارها
            </button>
          </div>
        </div>
      )}

      {/* Desktop Tabs */}
      <div className="no-print hidden md:flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl w-fit">
        <button
          type="button"
          onClick={() => onChangeTab('cases')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-colors ${
            activeTab === 'cases'
              ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <LayoutDashboard className="w-4 h-4" />
          <span>پرونده‌ها و اوراق مالیاتی</span>
        </button>

        <button
          type="button"
          onClick={() => onChangeTab('calendar')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-colors ${
            activeTab === 'calendar'
              ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <CalendarDays className="w-4 h-4" />
          <span>تقویم سررسید و هشدار پیامکی</span>
        </button>

        <button
          type="button"
          onClick={() => onChangeTab('reports')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-colors ${
            activeTab === 'reports'
              ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <BarChart3 className="w-4 h-4" />
          <span>نمودارها و گزارش‌های رسمی</span>
        </button>
      </div>

      {/* TAB 1: Cases Management */}
      {activeTab === 'cases' && (
        <div className="space-y-5">
          {/* Filter Bar */}
          <div className="no-print rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
            <div>
              <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
                جستجو در پرونده‌ها
              </label>
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="شماره برگه، یادداشت..."
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 pr-9 pl-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-600 min-h-[44px]"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
                فیلتر سال مالی
              </label>
              <FiscalYearCombobox
                value={filterYear}
                onChange={(yr) => setFilterYear(yr)}
                includeAllOption
                allLabel="همه سال‌ها"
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

            <div className="flex items-center gap-2">
              <div className="flex-1">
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
              {(filterYear !== null ||
                filterTaxType !== 'all' ||
                filterDocType !== 'all' ||
                searchQuery) && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="mt-5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 min-h-[44px] whitespace-nowrap"
                >
                  پاک‌کردن
                </button>
              )}
            </div>
          </div>

          {/* Empty State or Cases Table */}
          {cases.length === 0 ? (
            <div className="rounded-3xl bg-white dark:bg-slate-900 border border-dashed border-slate-300 dark:border-slate-700 py-16 px-6 text-center">
              <FolderPlus className="w-12 h-12 mx-auto text-slate-300 dark:text-slate-600" />
              <h2 className="mt-4 text-lg font-bold text-slate-900 dark:text-white">
                داشبورد مالیاتی این کسب‌وکار خالی است
              </h2>
              <p className="mt-2 text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto leading-relaxed">
                اولین پرونده یا برگ مالیاتی ({business.name}) را با انتخاب سال مالی، نوع مالیات، نوع اوراق و فایل پیوست ثبت کنید.
              </p>
              <button
                type="button"
                onClick={handleOpenNewCase}
                className="mt-6 inline-flex items-center gap-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white px-5 py-3 text-sm font-semibold min-h-[46px]"
              >
                <Plus className="w-4 h-4" />
                <span>ثبت اولین پرونده مالیاتی</span>
              </button>
            </div>
          ) : filteredCases.length === 0 ? (
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 py-12 px-6 text-center">
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                پرونده‌ای مطابق با فیلترهای انتخابی یافت نشد.
              </p>
              <button
                type="button"
                onClick={resetFilters}
                className="mt-3 text-xs font-semibold text-teal-700 dark:text-teal-400 hover:underline"
              >
                نمایش همه پرونده‌ها
              </button>
            </div>
          ) : (
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-right border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      <th className="py-3.5 px-4">سال مالی</th>
                      <th className="py-3.5 px-4">نوع مالیات و اوراق</th>
                      <th className="py-3.5 px-4">شماره ابلاغ</th>
                      <th className="py-3.5 px-4">تاریخ صدور / ابلاغ</th>
                      <th className="py-3.5 px-4">آخرین مهلت اعتراض / اقدام</th>
                      <th className="py-3.5 px-4">بدهی مالیاتی (ریال)</th>
                      <th className="py-3.5 px-4">وضعیت</th>
                      <th className="no-print py-3.5 px-4 text-left">عملیات</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                    {filteredCases.map((item) => {
                      const dueInfo = getDueBadgeText(item);
                      const statusInfo = getWorkflowBadgeInfo(item);
                      const deletionGuard = getTaxCaseDeletionGuard(item, cases);
                      const primaryDebt = item.taxDebtRials ?? item.amountRials;
                      return (
                        <tr
                          key={item.id}
                          onClick={() => handleOpenEditCase(item, false)}
                          className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors cursor-pointer"
                        >
                          <td className="py-3.5 px-4 font-bold text-slate-900 dark:text-white font-mono-num whitespace-nowrap">
                            {toPersianDigits(item.fiscalYear)}
                          </td>
                          <td className="py-3.5 px-4">
                            <p className="font-bold text-slate-900 dark:text-white">
                              {item.documentType}
                            </p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                              {item.taxType}
                              {item.season ? ` · فصل ${item.season}` : ''}
                            </p>
                          </td>
                          <td className="py-3.5 px-4 font-mono-num text-slate-700 dark:text-slate-300 whitespace-nowrap">
                            {item.documentNumber
                              ? toPersianDigits(item.documentNumber)
                              : '—'}
                          </td>
                          <td className="py-3.5 px-4 font-mono-num text-slate-700 dark:text-slate-300 whitespace-nowrap">
                            <p>صدور: {toPersianDigits(item.issueDate)}</p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                              ابلاغ:{' '}
                              {toPersianDigits(
                                item.notificationDate || item.issueDate,
                              )}
                            </p>
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <p className="font-mono-num text-slate-800 dark:text-slate-200 font-semibold">
                              {toPersianDigits(item.dueDate)}
                            </p>
                            <p className={`text-[11px] mt-0.5 ${dueInfo.className}`}>
                              {dueInfo.label}
                            </p>
                          </td>
                          <td className="py-3.5 px-4 font-bold text-slate-900 dark:text-white tabular-nums whitespace-nowrap">
                            {formatRials(primaryDebt)}
                          </td>
                          <td
                            className="py-3.5 px-4 whitespace-nowrap"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <div className="flex flex-col items-start gap-1.5">
                              <span
                                className={`inline-flex items-center rounded-lg border px-2.5 py-1 text-[11px] font-semibold ${statusInfo.badgeClass}`}
                              >
                                {statusInfo.label}
                              </span>
                              {item.article238ObjectionDate && (
                                <span className="text-[10px] text-slate-500 dark:text-slate-400 font-mono-num">
                                  اعتراض ۲۳۸: {toPersianDigits(item.article238ObjectionDate)}
                                </span>
                              )}
                              {item.boardObjectionDate && (
                                <span className="text-[10px] text-rose-600 dark:text-rose-400 font-mono-num font-semibold">
                                  ثبت هیأت: {toPersianDigits(item.boardObjectionDate)}
                                </span>
                              )}
                              {item.documentType === 'برگ تشخیص' && (
                                <button
                                  type="button"
                                  onClick={() => setWorkflowCase(item)}
                                  className="no-print inline-flex items-center gap-1 text-[11px] font-bold text-teal-700 dark:text-teal-400 hover:underline"
                                >
                                  <ArrowLeftRight className="w-3 h-3" />
                                  <span>تغییر وضعیت</span>
                                </button>
                              )}
                            </div>
                          </td>
                          <td
                            className="no-print py-3.5 px-4 text-left whitespace-nowrap"
                            onClick={(e) => e.stopPropagation()}
                          >
                            {deletionGuard.allowed &&
                            confirmDeleteCaseId === item.id ? (
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    onDeleteCase(item.id);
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
                                  onClick={() => handleOpenEditCase(item, true)}
                                  className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
                                  aria-label="ویرایش پرونده"
                                >
                                  <Edit3 className="w-4 h-4" />
                                </button>
                                {deletionGuard.allowed ? (
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteCaseId(item.id)}
                                    className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                                    aria-label="حذف پرونده"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                ) : (
                                  <span
                                    title={deletionGuard.reason}
                                    aria-label={deletionGuard.reason}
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
          )}
        </div>
      )}

      {/* TAB 2: Calendar & SMS Alerts */}
      {activeTab === 'calendar' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7">
            <JalaliDeadlineCalendar
              cases={cases}
              onSelectCase={handleOpenEditCase}
            />
          </div>

          <div className="lg:col-span-5 space-y-5">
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
                  <option value={7}>۷ روز قبل از سررسید</option>
                  <option value={14}>۱۴ روز قبل از سررسید</option>
                  <option value={30}>۳۰ روز قبل از سررسید</option>
                  <option value={60}>۶۰ روز قبل از سررسید</option>
                </select>
              </div>
            </div>

            {/* Approaching Deadlines List */}
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                لیست امور نزدیک به موعد مقرر
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                پرونده‌های ثبت‌شده در بازه {toPersianDigits(alertSettings.leadDays)} روز آینده
              </p>

              {upcomingAlerts.length === 0 ? (
                <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
                  در حال حاضر پرونده نزدیک به موعد یا معوقی برای این کسب‌وکار ثبت نشده است.
                </div>
              ) : (
                <div className="mt-4 space-y-3">
                  {upcomingAlerts.map(({taxCase, daysLeft}) => (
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

      {/* Mobile Bottom Tab Bar (Thumb-Zone Navigation for App Experience) */}
      <nav
        aria-label="ناوبری داشبورد موبایل"
        className="no-print md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 grid grid-cols-3 h-14"
      >
        <button
          type="button"
          onClick={() => onChangeTab('cases')}
          className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
            activeTab === 'cases'
              ? 'text-teal-700 dark:text-teal-400 font-bold'
              : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          <LayoutDashboard className="w-4 h-4" />
          <span>پرونده‌ها</span>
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
          <span>تقویم و هشدار</span>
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
          <span>گزارش و نمودار</span>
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
