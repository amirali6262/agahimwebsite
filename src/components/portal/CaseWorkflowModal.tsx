import React, {useEffect, useMemo, useState} from 'react';
import {useModalAccessibility} from '../../hooks/useModalAccessibility';
import {createId} from '../../utils/ids';
import {
  AlertTriangle,
  ArrowLeftRight,
  CalendarClock,
  CheckCircle2,
  Copy,
  Eye,
  FileCheck2,
  FileText,
  Gavel,
  History,
  Landmark,
  Paperclip,
  Scale,
  ShieldCheck,
  Trash2,
  Upload,
  UserCheck,
  X,
} from 'lucide-react';
import {
  AttachmentMeta,
  CaseEventType,
  EntityType,
  TaxCase,
  TaxCaseEvent,
  TaxCaseWorkflowStatus,
  WorkflowEvent,
  WorkflowStageId,
} from '../../types/tax';
import {
  buildPerformanceFinalFormState,
  computePerformanceFinalForm,
  PerformanceFinalFormState,
  PerformanceFinalSheetForm,
} from './PerformanceFinalSheetForm';
import {getFinalSheetAutoPayments} from '../../utils/casePayments';
import {
  formatDocumentTitle,
  getEffectiveWorkflowStage,
} from '../../utils/caseChains';
import {
  CaseEventUpdateResult,
  resolveCaseEngine,
} from '../../utils/caseLifecycle';
import {
  addDaysToJalali,
  addDeadlineDays,
  formatGroupedDigits,
  formatRials,
  getTodayJalali,
  getTodayJalaliString,
  parseGroupedNumber,
  parseJalaliString,
  toEnglishDigits,
  toPersianDigits,
} from '../../utils/jalali';
import {saveAttachmentBlob, validateAttachmentFile} from '../../utils/storage';
import {FormattedNumberInput} from '../common/FormattedNumberInput';
import {JalaliDatePicker} from '../common/JalaliDatePicker';
import {EventsCaseWorkflowModal} from './EventsCaseWorkflowModal';
import {SpecialistReferralButton} from './SpecialistReferralModal';

export type BoardAuthority = 'primary' | 'appeal' | 'parallel';

export type WorkflowActionId =
  | 'accept_final'
  | 'art238_object'
  | 'board_primary_direct'
  | 'art238_expert'
  | 'art238_agree'
  | 'art238_disagree_final'
  | 'art238_disagree_board'
  | 'board_invite'
  | 'board_expert'
  | 'board_reinvite'
  | 'board_invite_reschedule_not_held'
  | 'board_invite_reschedule_taxpayer'
  | 'board_verdict_confirm'
  | 'board_verdict_adjust'
  | 'primary_verdict_final'
  | 'appeal_object'
  | 'parallel_finalize'
  | 'supreme_object'
  | 'supreme_remand'
  | 'supreme_affirm'
  | 'divan_object'
  | 'divan_remand'
  | 'divan_affirm'
  | 'divan_direct_request'
  | 'divan_direct_accept_expert'
  | 'divan_direct_reject'
  | 'divan_direct_verdict_confirm'
  | 'divan_direct_verdict_adjust'
  | 'art251_object'
  | 'art251_verdict_confirm'
  | 'art251_verdict_adjust';

export interface NewAssessmentPayload {
  documentNumber: string;
  issueDate: string;
  notificationDate: string;
  dueDate: string;
  amountRials: number;
  taxableIncomeRials?: number;
  article105IncentiveRials?: number;
  assessedTaxRials?: number;
  taxPenaltiesRials?: number;
  taxExemptionRials?: number;
  paidTaxRials?: number;
  goodComplianceRewardRials?: number;
  taxDebtRials?: number;
  notes: string;
}

export interface WorkflowSubmissionPayload {
  action: WorkflowActionId;
  authority?: BoardAuthority;
  nextStage: WorkflowStageId;
  nextStatus: TaxCaseWorkflowStatus;
  event: WorkflowEvent;
  dueDateOverride?: string;
  article238ObjectionDate?: string;
  boardObjectionDate?: string;
  boardInviteNumber?: string;
  boardInviteNotificationDate?: string;
  boardHearingDate?: string;
  boardHearingTime?: string;
  boardHearingLocation?: string;
  expertOrderNumber?: string;
  expertOrderDate?: string;
  expertName?: string;
  boardVerdictNumber?: string;
  boardVerdictDate?: string;
  parallelOrigin?: 'supreme_council' | 'divan';
  issueFinalSheet?: {
    documentNumber: string;
    issueDate: string;
    notificationDate: string;
    dueDate: string;
    sourceUpdateStatus: TaxCaseWorkflowStatus;
  };
  newAssessment?: NewAssessmentPayload;
  applyAdjustmentInPlace?: boolean;
  uploadedAttachment?: AttachmentMeta;
}

interface CaseWorkflowModalProps {
  businessName: string;
  taxCase: TaxCase;
  entityType?: EntityType;
  initialSelectedEventType?: CaseEventType;
  initialStepCursor?: number;
  insertBeforeEventId?: string;
  onClose: () => void;
  onSubmit: (payload: WorkflowSubmissionPayload) => void;
  onAppendEvent?: (taxCaseId: string, newEvent: TaxCaseEvent) => void;
  onInsertEventsBefore?: (
    taxCaseId: string,
    beforeEventId: string,
    newEvents: TaxCaseEvent[],
    options?: { allowVoidIncompatibleDownstream?: boolean },
  ) => CaseEventUpdateResult;
  onUpdateEvent?: (
    taxCaseId: string,
    eventId: string,
    updatedEvent: TaxCaseEvent,
    options?: { allowVoidIncompatibleDownstream?: boolean },
  ) => CaseEventUpdateResult;
  onVoidLastEvent?: (taxCaseId: string, reason: string) => void;
  onDeleteCaseEventWithHierarchy?: (
    taxCaseId: string,
    eventId: string,
    reason: string,
    options?: { cascadeDependent?: boolean; hardDelete?: boolean },
  ) => CaseEventUpdateResult;
  onDeleteWorkflowEvent?: (taxCaseId: string, eventId: string) => void;
  onRequestDeleteCase?: (taxCase: TaxCase) => void;
  onPreviewAttachment?: (attachment: AttachmentMeta) => void;
  onOpenSpecialistReferral?: (taxCase: TaxCase) => void;
}

interface ActionOption {
  id: WorkflowActionId;
  title: string;
  subtitle: string;
  tone: 'teal' | 'amber' | 'rose' | 'slate';
  icon: React.ReactNode;
}

const AUTHORITY_LABEL: Record<BoardAuthority, string> = {
  primary: 'هیأت حل اختلاف مالیاتی بدوی',
  appeal: 'هیأت حل اختلاف مالیاتی تجدیدنظر',
  parallel: 'هیأت همعرض حل اختلاف مالیاتی',
};

function getBoardAuthorityFromStage(stage: WorkflowStageId): BoardAuthority {
  if (stage.startsWith('board_appeal_')) return 'appeal';
  if (stage.startsWith('board_parallel_')) return 'parallel';
  return 'primary';
}

function getStepperIndex(stage: WorkflowStageId): number {
  if (stage === 'initial_assessment') return 0;
  if (stage === 'art238_objected' || stage === 'art238_expert_order') return 1;
  if (stage.startsWith('board_primary_')) return 2;
  if (stage.startsWith('board_appeal_') || stage.startsWith('board_parallel_'))
    return 3;
  return 4;
}

const LegacyCaseWorkflowModal: React.FC<CaseWorkflowModalProps> = ({
  businessName,
  taxCase,
  onClose,
  onSubmit,
  onDeleteWorkflowEvent,
  onRequestDeleteCase,
  onPreviewAttachment,
  onOpenSpecialistReferral,
}) => {
  const dialogRef = useModalAccessibility<HTMLDivElement>(true, onClose);
  const today = getTodayJalali();
  const todayStr = getTodayJalaliString();
  const defaultDue = addDeadlineDays(todayStr, 30) ?? addDaysToJalali(today.jy, today.jm, today.jd, 30);
  const defaultHearingDue = addDaysToJalali(today.jy, today.jm, today.jd, 15);

  const currentStage = getEffectiveWorkflowStage(taxCase);
  const boardAuthority = getBoardAuthorityFromStage(currentStage);
  const stepIndex = getStepperIndex(currentStage);

  const existingHistory = useMemo<WorkflowEvent[]>(() => {
    if (taxCase.workflowEvents && taxCase.workflowEvents.length > 0) {
      return taxCase.workflowEvents;
    }
    // Synthesize readable fallback history for legacy cases without workflowEvents
    const fallback: WorkflowEvent[] = [];
    if (taxCase.article238ObjectionDate) {
      fallback.push({
        id: 'legacy_238',
        stageId: 'art238_objected',
        title: 'ثبت اعتراض ماده ۲۳۸ ق.م.م',
        authorityLabel: 'ممیز کل (ماده ۲۳۸)',
        date: taxCase.article238ObjectionDate,
        createdAt: taxCase.createdAt,
      });
    }
    if (taxCase.boardObjectionDate) {
      fallback.push({
        id: 'legacy_board_obj',
        stageId: 'board_primary_objected',
        title: 'ثبت اعتراض به هیأت حل اختلاف مالیاتی',
        authorityLabel: 'هیأت حل اختلاف بدوی',
        date: taxCase.boardObjectionDate,
        createdAt: taxCase.createdAt,
      });
    }
    if (taxCase.boardInviteNumber) {
      fallback.push({
        id: 'legacy_invite',
        stageId: 'board_primary_invited',
        title: 'ابلاغ دعوت به هیأت بدوی',
        authorityLabel: 'هیأت حل اختلاف بدوی',
        referenceNumber: taxCase.boardInviteNumber,
        date: taxCase.boardInviteNotificationDate,
        hearingDate: taxCase.boardHearingDate,
        hearingTime: taxCase.boardHearingTime,
        hearingLocation: taxCase.boardHearingLocation,
        createdAt: taxCase.createdAt,
      });
    }
    if (taxCase.expertOrderNumber) {
      fallback.push({
        id: 'legacy_expert',
        stageId: 'board_primary_expert_order',
        title: 'ابلاغ قرار کارشناسی',
        authorityLabel: 'هیأت حل اختلاف بدوی',
        referenceNumber: taxCase.expertOrderNumber,
        date: taxCase.expertOrderDate,
        expertName: taxCase.expertName,
        createdAt: taxCase.createdAt,
      });
    }
    if (taxCase.boardVerdictNumber) {
      fallback.push({
        id: 'legacy_verdict',
        stageId: 'board_primary_verdict',
        title: 'ابلاغ رای هیأت',
        authorityLabel: 'هیأت حل اختلاف بدوی',
        referenceNumber: taxCase.boardVerdictNumber,
        date: taxCase.boardVerdictDate,
        createdAt: taxCase.createdAt,
      });
    }
    return fallback;
  }, [taxCase]);

  const availableActions = useMemo<ActionOption[]>(() => {
    switch (currentStage) {
      case 'initial_assessment':
        return [
          {
            id: 'accept_final',
            title: 'تایید (تمکین) و صدور برگ قطعی',
            subtitle: `پذیرش ${taxCase.documentType} و صدور برگ قطعی`,
            tone: 'teal',
            icon: <CheckCircle2 className="w-4 h-4" />,
          },
          {
            id: 'art238_object',
            title: 'ثبت اعتراض ماده ۲۳۸ ق.م.م',
            subtitle: 'رسیدگی نزد ممیز کل و امکان توافق یا قرار کارشناسی',
            tone: 'amber',
            icon: <Scale className="w-4 h-4" />,
          },
          {
            id: 'board_primary_direct',
            title: 'ارجاع مستقیم به هیأت بدوی',
            subtitle: 'ثبت اعتراض مستقیم در هیأت حل اختلاف مالیاتی بدوی',
            tone: 'rose',
            icon: <Gavel className="w-4 h-4" />,
          },
        ];

      case 'art238_objected':
        return [
          {
            id: 'art238_expert',
            title: 'قرار کارشناسی مجدد ۲۳۸ (اختیاری)',
            subtitle: 'ارجاع پرونده به کارشناسی مجدد در مرحله ماده ۲۳۸',
            tone: 'amber',
            icon: <UserCheck className="w-4 h-4" />,
          },
          {
            id: 'art238_agree',
            title: 'توافق / تمکین و ارقام جدید',
            subtitle: 'توافق با ممیز کل و صدور برگ تشخیص جدید',
            tone: 'teal',
            icon: <FileCheck2 className="w-4 h-4" />,
          },
          {
            id: 'art238_disagree_final',
            title: 'عدم توافق و صدور برگ قطعی',
            subtitle: 'بستن پرونده در ۲۳۸ و صدور برگ قطعی عینی',
            tone: 'slate',
            icon: <CheckCircle2 className="w-4 h-4" />,
          },
          {
            id: 'art238_disagree_board',
            title: 'عدم توافق و ارجاع به هیأت بدوی',
            subtitle: 'ثبت اعتراض به هیأت حل اختلاف مالیاتی بدوی',
            tone: 'rose',
            icon: <Gavel className="w-4 h-4" />,
          },
        ];

      case 'art238_expert_order':
        return [
          {
            id: 'art238_agree',
            title: 'توافق / تمکین با برگ تشخیص جدید',
            subtitle: 'ثبت ارقام توافق‌شده پس از کارشناسی ۲۳۸',
            tone: 'teal',
            icon: <FileCheck2 className="w-4 h-4" />,
          },
          {
            id: 'art238_disagree_final',
            title: 'عدم توافق و صدور برگ قطعی',
            subtitle: 'انصراف از اعتراض هیأت و صدور برگ قطعی',
            tone: 'slate',
            icon: <CheckCircle2 className="w-4 h-4" />,
          },
          {
            id: 'art238_disagree_board',
            title: 'عدم توافق و ارجاع به هیأت بدوی',
            subtitle: 'ثبت اعتراض به هیأت حل اختلاف مالیاتی بدوی',
            tone: 'rose',
            icon: <Gavel className="w-4 h-4" />,
          },
        ];

      case 'board_primary_objected':
      case 'board_appeal_objected':
      case 'board_parallel_objected':
        return [
          {
            id: 'board_invite',
            title: `ثبت ابلاغ دعوت به ${AUTHORITY_LABEL[boardAuthority]}`,
            subtitle: 'ورود شماره و تاریخ ابلاغ، تاریخ، ساعت و مکان جلسه رسیدگی',
            tone: 'amber',
            icon: <CalendarClock className="w-4 h-4" />,
          },
        ];

      case 'board_primary_invited':
      case 'board_appeal_invited':
      case 'board_parallel_invited':
        return [
          {
            id: 'board_expert',
            title: 'صدور قرار کارشناسی (اختیاری)',
            subtitle: `اجرای قرار کارشناسی در ${AUTHORITY_LABEL[boardAuthority]}`,
            tone: 'amber',
            icon: <UserCheck className="w-4 h-4" />,
          },
          {
            id: 'board_verdict_confirm',
            title: 'رای نهایی: تایید عینی برگ تشخیص',
            subtitle:
              boardAuthority === 'appeal'
                ? 'تایید عینی رای و صدور الزامی برگ قطعی'
                : 'صدور رای هیأت بدون تغییر ارقام',
            tone: 'rose',
            icon: <Gavel className="w-4 h-4" />,
          },
          {
            id: 'board_verdict_adjust',
            title: 'رای نهایی: تعدیل برگ تشخیص',
            subtitle:
              boardAuthority === 'appeal'
                ? 'ثبت ارقام تعدیل‌شده و صدور الزامی برگ قطعی'
                : 'ورود ارقام جدید تعدیل‌شده بر اساس رای هیأت',
            tone: 'teal',
            icon: <FileCheck2 className="w-4 h-4" />,
          },
          {
            id: 'board_invite_reschedule_not_held',
            title: 'ابلاغ مجدد دعوت (عدم برگزاری جلسه قبلی)',
            subtitle: 'تنظیم و ابلاغ دعوت جدید به دلیل عدم برگزاری جلسه قبلی',
            tone: 'amber',
            icon: <CalendarClock className="w-4 h-4" />,
          },
          {
            id: 'board_invite_reschedule_taxpayer',
            title: 'تجدید دعوت به درخواست مودی',
            subtitle: 'ثبت دعوت جدید در صورت موافقت سازمان امور مالیاتی',
            tone: 'amber',
            icon: <CalendarClock className="w-4 h-4" />,
          },
        ];

      case 'board_primary_expert_order':
      case 'board_appeal_expert_order':
      case 'board_parallel_expert_order':
        return [
          {
            id: 'board_reinvite',
            title: `جلسه استماع ${AUTHORITY_LABEL[boardAuthority]} (پس از اجرای قرار کارشناسی)`,
            subtitle: 'ثبت شماره ابلاغ، تاریخ، ساعت و مکان جلسه استماع پس از قرار',
            tone: 'amber',
            icon: <CalendarClock className="w-4 h-4" />,
          },
        ];

      case 'board_primary_expert_reinvited':
      case 'board_appeal_expert_reinvited':
      case 'board_parallel_expert_reinvited':
        return [
          {
            id: 'board_verdict_confirm',
            title: 'رای نهایی پس از قرار: تایید عینی',
            subtitle:
              boardAuthority === 'appeal'
                ? 'تایید عینی برگ تشخیص و صدور الزامی برگ قطعی'
                : 'تایید عینی برگ تشخیص پس از بررسی قرار کارشناسی',
            tone: 'rose',
            icon: <Gavel className="w-4 h-4" />,
          },
          {
            id: 'board_verdict_adjust',
            title: 'رای نهایی پس از قرار: تعدیل ارقام',
            subtitle:
              boardAuthority === 'appeal'
                ? 'تعدیل ارقام و صدور الزامی برگ قطعی'
                : 'ثبت ارقام جدید تعدیل‌شده بر اساس گزارش کارشناسی',
            tone: 'teal',
            icon: <FileCheck2 className="w-4 h-4" />,
          },
          {
            id: 'board_invite_reschedule_not_held',
            title: 'ابلاغ مجدد جلسه استماع (عدم برگزاری جلسه قبلی)',
            subtitle: 'تنظیم و ابلاغ جلسه استماع جدید پس از قرار کارشناسی',
            tone: 'amber',
            icon: <CalendarClock className="w-4 h-4" />,
          },
          {
            id: 'board_invite_reschedule_taxpayer',
            title: 'تجدید جلسه استماع به درخواست مودی',
            subtitle: 'در صورت موافقت سازمان امور مالیاتی با درخواست تجدید جلسه',
            tone: 'amber',
            icon: <CalendarClock className="w-4 h-4" />,
          },
        ];

      case 'board_primary_verdict':
        return [
          {
            id: 'primary_verdict_final',
            title: 'عدم اعتراض و صدور برگ قطعی',
            subtitle: 'پذیرش رای هیأت بدوی و صدور برگ قطعی مالیاتی',
            tone: 'teal',
            icon: <CheckCircle2 className="w-4 h-4" />,
          },
          {
            id: 'appeal_object',
            title: 'اعتراض و ارجاع به هیأت تجدیدنظر',
            subtitle: 'ثبت اعتراض مودی به رای هیأت بدوی جهت رسیدگی در تجدیدنظر',
            tone: 'rose',
            icon: <Gavel className="w-4 h-4" />,
          },
        ];

      case 'board_parallel_verdict':
        return [
          ...(taxCase.parallelOrigin === 'divan'
            ? [
                {
                  id: 'divan_direct_request' as WorkflowActionId,
                  title: 'شکایت مجدد دیوان (درخواست رای مستقیم)',
                  subtitle:
                    'اعتراض مجدد به رای همعرض و درخواست صدور رای مستقیم با کارشناس رسمی',
                  tone: 'rose' as const,
                  icon: <Landmark className="w-4 h-4" />,
                },
              ]
            : [
                {
                  id: 'divan_object' as WorkflowActionId,
                  title: 'دادخواست به دیوان عدالت اداری',
                  subtitle: 'ثبت شکایت نسبت به رای هیأت همعرض در دیوان عدالت اداری',
                  tone: 'rose' as const,
                  icon: <Landmark className="w-4 h-4" />,
                },
              ]),
          {
            id: 'art251_object',
            title: 'اعتراض ماده ۲۵۱ مکرر ق.م.م',
            subtitle: 'شکایت فوق‌العاده به هیأت ماده ۲۵۱ مکرر (بدون قرار کارشناسی)',
            tone: 'amber',
            icon: <ShieldCheck className="w-4 h-4" />,
          },
          {
            id: 'parallel_finalize',
            title: 'تثبیت رای همعرض و برگ قطعی نهایی',
            subtitle: 'پایان دادرسی و قطعی‌شدن رای هیأت همعرض',
            tone: 'teal',
            icon: <CheckCircle2 className="w-4 h-4" />,
          },
        ];

      case 'supreme_council_objected':
        return [
          {
            id: 'supreme_remand',
            title: 'نقض رای و ارجاع به هیأت همعرض حل اختلاف مالیاتی',
            subtitle:
              'نقض توسط شورای عالی مالیاتی و شروع رسیدگی در هیأت همعرض حل اختلاف مالیاتی',
            tone: 'amber',
            icon: <Gavel className="w-4 h-4" />,
          },
          {
            id: 'supreme_affirm',
            title: 'عدم نقض (ابرام رای توسط شورا)',
            subtitle: 'تایید رای در شورای عالی (امکان دیوان عدالت یا ۲۵۱ مکرر محفوظ است)',
            tone: 'teal',
            icon: <CheckCircle2 className="w-4 h-4" />,
          },
        ];

      case 'divan_objected': {
        const hasVisitedArt251 = Boolean(
          taxCase.workflowEvents?.some((e) => e.stageId === 'art251_objected'),
        );
        const actions: ActionOption[] = [
          {
            id: 'divan_remand',
            title: 'نقض رای و ارجاع به هیأت همعرض حل اختلاف مالیاتی',
            subtitle:
              'نقض در دیوان عدالت اداری و ارجاع مجدد به هیأت همعرض حل اختلاف مالیاتی',
            tone: 'amber',
            icon: <Gavel className="w-4 h-4" />,
          },
          {
            id: 'divan_affirm',
            title: 'عدم نقض (رد شکایت در دیوان)',
            subtitle: 'تایید رای در دیوان (امکان اعتراض ماده ۲۵۱ مکرر باقی می‌ماند)',
            tone: 'teal',
            icon: <CheckCircle2 className="w-4 h-4" />,
          },
        ];
        if (!hasVisitedArt251) {
          actions.push({
            id: 'art251_object',
            title: 'ثبت هم‌زمان اعتراض ماده ۲۵۱ مکرر',
            subtitle:
              'رسیدگی ۲۵۱ مکرر تا تعیین تکلیف نهایی دیوان عدالت متوقف می‌ماند',
            tone: 'amber',
            icon: <ShieldCheck className="w-4 h-4" />,
          });
        }
        return actions;
      }

      case 'divan_direct_requested': {
        const hasVisitedArt251 = Boolean(
          taxCase.workflowEvents?.some((e) => e.stageId === 'art251_objected'),
        );
        const actions: ActionOption[] = [
          {
            id: 'divan_direct_accept_expert',
            title: 'پذیرش دیوان و ارجاع به کارشناس رسمی',
            subtitle: 'صدور قرار ارجاع به کارشناس رسمی دادگستری از سوی دیوان',
            tone: 'amber',
            icon: <UserCheck className="w-4 h-4" />,
          },
          {
            id: 'divan_direct_reject',
            title: 'عدم پذیرش درخواست رای مستقیم',
            subtitle: 'رد شکایت مجدد در دیوان عدالت اداری',
            tone: 'slate',
            icon: <CheckCircle2 className="w-4 h-4" />,
          },
        ];
        if (!hasVisitedArt251) {
          actions.push({
            id: 'art251_object',
            title: 'ثبت هم‌زمان اعتراض ماده ۲۵۱ مکرر',
            subtitle:
              'رسیدگی ۲۵۱ مکرر تا تعیین تکلیف نهایی دیوان عدالت متوقف می‌ماند',
            tone: 'amber',
            icon: <ShieldCheck className="w-4 h-4" />,
          });
        }
        return actions;
      }

      case 'divan_direct_expert_order': {
        const hasVisitedArt251 = Boolean(
          taxCase.workflowEvents?.some((e) => e.stageId === 'art251_objected'),
        );
        const actions: ActionOption[] = [
          {
            id: 'divan_direct_verdict_confirm',
            title: 'رای مستقیم دیوان: تایید عینی',
            subtitle: 'صدور رای مستقیم و نهایی دیوان عدالت بدون تعدیل ارقام',
            tone: 'rose',
            icon: <Landmark className="w-4 h-4" />,
          },
          {
            id: 'divan_direct_verdict_adjust',
            title: 'رای مستقیم دیوان: تعدیل مستقیم ارقام',
            subtitle: 'صدور رای نهایی دیوان و اصلاح مستقیم ارقام مالیاتی',
            tone: 'teal',
            icon: <FileCheck2 className="w-4 h-4" />,
          },
        ];
        if (!hasVisitedArt251) {
          actions.push({
            id: 'art251_object',
            title: 'ثبت هم‌زمان اعتراض ماده ۲۵۱ مکرر',
            subtitle:
              'رسیدگی ۲۵۱ مکرر تا تعیین تکلیف نهایی دیوان عدالت متوقف می‌ماند',
            tone: 'amber',
            icon: <ShieldCheck className="w-4 h-4" />,
          });
        }
        return actions;
      }

      case 'art251_objected': {
        const hasVisitedDivan = Boolean(
          taxCase.workflowEvents?.some(
            (e) =>
              e.stageId === 'divan_objected' ||
              e.stageId === 'divan_direct_requested',
          ),
        );
        const actions: ActionOption[] = [
          {
            id: 'art251_verdict_confirm',
            title: 'رای نهایی ماده ۲۵۱ مکرر: تایید / رد',
            subtitle: 'صدور مستقیم رای نهایی هیأت ۲۵۱ مکرر بدون قرار کارشناسی',
            tone: 'rose',
            icon: <ShieldCheck className="w-4 h-4" />,
          },
          {
            id: 'art251_verdict_adjust',
            title: 'رای نهایی ماده ۲۵۱ مکرر: تعدیل مستقیم',
            subtitle: 'اصلاح مستقیم ارقام بر اساس رای هیأت ماده ۲۵۱ مکرر',
            tone: 'teal',
            icon: <FileCheck2 className="w-4 h-4" />,
          },
        ];
        if (!hasVisitedDivan) {
          actions.push({
            id: 'divan_object',
            title: 'ثبت هم‌زمان شکایت به دیوان عدالت اداری',
            subtitle:
              'حفظ مهلت قانونی دیوان؛ رسیدگی ۲۵۱ مکرر تا رأی دیوان متوقف می‌شود',
            tone: 'rose',
            icon: <Landmark className="w-4 h-4" />,
          });
        }
        return actions;
      }

      case 'closed_no_remand': {
        const hasVisitedArt251 = Boolean(
          taxCase.workflowEvents?.some((e) => e.stageId === 'art251_objected'),
        );
        if (hasVisitedArt251) return [];
        return [
          {
            id: 'art251_object',
            title: 'اعتراض ماده ۲۵۱ مکرر ق.م.م',
            subtitle:
              'ثبت شکایت در هیأت ویژه ماده ۲۵۱ مکرر (صدور رای مستقیم نهایی)',
            tone: 'teal',
            icon: <ShieldCheck className="w-4 h-4" />,
          },
        ];
      }

      case 'finalized':
      default: {
        const hasVisitedSupreme =
          taxCase.parallelOrigin === 'supreme_council' ||
          Boolean(
            taxCase.workflowEvents?.some(
              (e) => e.stageId === 'supreme_council_objected',
            ),
          );
        const actions: ActionOption[] = [];
        if (!hasVisitedSupreme) {
          actions.push({
            id: 'supreme_object',
            title: 'اعتراض به شورای عالی مالیاتی',
            subtitle: 'ثبت دادخواست/اعتراض به رای تجدیدنظر در شورای عالی مالیاتی',
            tone: 'amber',
            icon: <Scale className="w-4 h-4" />,
          });
        }
        actions.push(
          {
            id: 'divan_object',
            title: 'شکایت به دیوان عدالت اداری',
            subtitle: 'ثبت دادخواست ابطال رای در دیوان عدالت اداری',
            tone: 'rose',
            icon: <Landmark className="w-4 h-4" />,
          },
          {
            id: 'art251_object',
            title: 'اعتراض ماده ۲۵۱ مکرر ق.م.م',
            subtitle: 'ثبت شکایت در هیأت ویژه ماده ۲۵۱ مکرر (صدور رای مستقیم نهایی)',
            tone: 'teal',
            icon: <ShieldCheck className="w-4 h-4" />,
          },
        );
        return actions;
      }
    }
  }, [currentStage, boardAuthority, taxCase.parallelOrigin, taxCase.documentType, taxCase.workflowEvents]);

  const [selectedAction, setSelectedAction] = useState<WorkflowActionId>(
    () => availableActions[0]?.id ?? 'divan_object',
  );
  useEffect(() => {
    if (availableActions[0]) {
      setSelectedAction(availableActions[0].id);
    }
    setTaxAdminApproved(false);
    setError('');
  }, [availableActions]);

  const [historyOpen, setHistoryOpen] = useState(false);
  const [confirmDeleteEventId, setConfirmDeleteEventId] = useState<string | null>(
    null,
  );
  const [checkedDocs, setCheckedDocs] = useState<Record<string, boolean>>({});

  // Common dynamic input states
  const [actionDate, setActionDate] = useState(todayStr);
  const [referenceNumber, setReferenceNumber] = useState('');
  const [hearingDate, setHearingDate] = useState(defaultHearingDue);
  const [hearingTime, setHearingTime] = useState('');
  const [hearingLocation, setHearingLocation] = useState('');
  const [taxAdminApproved, setTaxAdminApproved] = useState(false);
  const [expertName, setExpertName] = useState('');
  const [dueDate, setDueDate] = useState(defaultDue);
  const [actionNotes, setActionNotes] = useState('');

  // Final document fields (issued automatically on accept_final, art238_disagree_final, primary_verdict_final, and appeal verdicts)
  const [finalDocNumber, setFinalDocNumber] = useState(
    taxCase.documentNumber ? `${taxCase.documentNumber}-قطعی` : '',
  );
  const [finalIssueDate, setFinalIssueDate] = useState(todayStr);
  const [finalNotificationDate, setFinalNotificationDate] = useState(todayStr);
  const [finalDueDate, setFinalDueDate] = useState(defaultDue);

  // Adjusted assessment numeric cockpit states
  const [newDocNumber, setNewDocNumber] = useState(
    taxCase.documentNumber ? `${taxCase.documentNumber}-تعدیل` : '',
  );
  const [newIssueDate, setNewIssueDate] = useState(todayStr);
  const [newNotificationDate, setNewNotificationDate] = useState(todayStr);
  const [newDueDate, setNewDueDate] = useState(defaultDue);
  const [taxableIncomeInput, setTaxableIncomeInput] = useState('');
  const [article105IncentiveInput, setArticle105IncentiveInput] = useState('');
  const [assessedTaxInput, setAssessedTaxInput] = useState('');
  const [taxPenaltiesInput, setTaxPenaltiesInput] = useState('');
  const [taxExemptionInput, setTaxExemptionInput] = useState('');
  const [paidTaxInput, setPaidTaxInput] = useState('');
  const [goodComplianceRewardInput, setGoodComplianceRewardInput] = useState('');
  const [taxDebtInput, setTaxDebtInput] = useState('');
  const [taxDebtManualOverride, setTaxDebtManualOverride] = useState(false);

  const [performanceFinalState, setPerformanceFinalState] =
    useState<PerformanceFinalFormState>(() =>
      buildPerformanceFinalFormState(
        taxCase.finalSheetPerformanceBreakdown,
        {
          taxableIncomeRials: taxCase.taxableIncomeRials,
          assessedTaxRials: taxCase.assessedTaxRials,
          taxPenaltiesRials: taxCase.taxPenaltiesRials,
          article105IncentiveRials: taxCase.article105IncentiveRials,
          taxExemptionRials: taxCase.taxExemptionRials,
          paidTaxRials: taxCase.paidTaxRials,
          goodComplianceRewardRials: taxCase.goodComplianceRewardRials,
          taxDebtRials: taxCase.taxDebtRials ?? taxCase.amountRials ?? 0,
        },
        taxCase,
      ),
    );

  const autoFinalPayments = useMemo(
    () => getFinalSheetAutoPayments(taxCase),
    [taxCase],
  );

  const handlePerformanceFinalChange = (next: PerformanceFinalFormState) => {
    setPerformanceFinalState(next);
    const calc = computePerformanceFinalForm(next, autoFinalPayments);
    setTaxableIncomeInput(String(Math.max(0, calc.netTaxable)));
    setAssessedTaxInput(String(Math.max(0, calc.taxGross)));
    setTaxExemptionInput(
      String(Math.max(0, calc.taxDiscount + calc.penaltyWaiver)),
    );
    setPaidTaxInput(String(Math.max(0, calc.taxPaid)));
    setTaxPenaltiesInput(String(Math.max(0, calc.penaltiesTotal)));
    setGoodComplianceRewardInput(String(Math.max(0, calc.rewardSum)));
    setArticle105IncentiveInput('0');
    setTaxDebtManualOverride(false);
    setTaxDebtInput(String(Math.max(0, calc.totalDebt)));
  };

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');

  const syncPlus30 = (nextDate: string, setter: (v: string) => void) => {
    const adjusted = addDeadlineDays(nextDate, 30);
    if (adjusted) {
      setter(adjusted);
    }
  };

  const computeTaxDebtDigits = (vals: {
    assessed: string;
    penalties: string;
    exemption: string;
    paid: string;
    reward: string;
  }) => {
    const hasAny = Boolean(
      vals.assessed ||
        vals.penalties ||
        vals.exemption ||
        vals.paid ||
        vals.reward,
    );
    if (!hasAny) return '';
    const total =
      (parseGroupedNumber(vals.assessed) ?? 0) +
      (parseGroupedNumber(vals.penalties) ?? 0) -
      ((parseGroupedNumber(vals.exemption) ?? 0) +
        (parseGroupedNumber(vals.paid) ?? 0) +
        (parseGroupedNumber(vals.reward) ?? 0));
    return String(Math.max(0, total));
  };

  const updateDebtComponent = (
    field: 'assessed' | 'penalties' | 'exemption' | 'paid' | 'reward',
    nextVal: string,
  ) => {
    const nextState = {
      assessed: field === 'assessed' ? nextVal : assessedTaxInput,
      penalties: field === 'penalties' ? nextVal : taxPenaltiesInput,
      exemption: field === 'exemption' ? nextVal : taxExemptionInput,
      paid: field === 'paid' ? nextVal : paidTaxInput,
      reward: field === 'reward' ? nextVal : goodComplianceRewardInput,
    };
    if (field === 'assessed') setAssessedTaxInput(nextVal);
    if (field === 'penalties') setTaxPenaltiesInput(nextVal);
    if (field === 'exemption') setTaxExemptionInput(nextVal);
    if (field === 'paid') setPaidTaxInput(nextVal);
    if (field === 'reward') setGoodComplianceRewardInput(nextVal);

    if (!taxDebtManualOverride) {
      setTaxDebtInput(computeTaxDebtDigits(nextState));
    }
  };

  const handleCopyPreviousNumbers = () => {
    setTaxableIncomeInput(
      taxCase.taxableIncomeRials !== undefined
        ? String(taxCase.taxableIncomeRials)
        : '',
    );
    setArticle105IncentiveInput(
      taxCase.article105IncentiveRials !== undefined
        ? String(taxCase.article105IncentiveRials)
        : '',
    );
    setAssessedTaxInput(
      taxCase.assessedTaxRials !== undefined
        ? String(taxCase.assessedTaxRials)
        : '',
    );
    setTaxPenaltiesInput(
      taxCase.taxPenaltiesRials !== undefined
        ? String(taxCase.taxPenaltiesRials)
        : '',
    );
    setTaxExemptionInput(
      taxCase.taxExemptionRials !== undefined
        ? String(taxCase.taxExemptionRials)
        : '',
    );
    setPaidTaxInput(
      taxCase.paidTaxRials !== undefined ? String(taxCase.paidTaxRials) : '',
    );
    setGoodComplianceRewardInput(
      taxCase.goodComplianceRewardRials !== undefined
        ? String(taxCase.goodComplianceRewardRials)
        : '',
    );
    setTaxDebtManualOverride(false);
    setTaxDebtInput(
      taxCase.taxDebtRials !== undefined ? String(taxCase.taxDebtRials) : '',
    );
  };

  const buildAdjustedAssessmentPayload = (): NewAssessmentPayload | null => {
    const parsedIncome = parseGroupedNumber(taxableIncomeInput);
    const parsedIncentive = parseGroupedNumber(article105IncentiveInput);
    const parsedAssessed = parseGroupedNumber(assessedTaxInput);
    const parsedPenalties = parseGroupedNumber(taxPenaltiesInput);
    const parsedExemption = parseGroupedNumber(taxExemptionInput);
    const parsedPaid = parseGroupedNumber(paidTaxInput);
    const parsedReward = parseGroupedNumber(goodComplianceRewardInput);
    const parsedDebt = parseGroupedNumber(taxDebtInput);

    const hasAnyNewFigure =
      parsedIncome !== undefined ||
      parsedIncentive !== undefined ||
      parsedAssessed !== undefined ||
      parsedPenalties !== undefined ||
      parsedExemption !== undefined ||
      parsedPaid !== undefined ||
      parsedReward !== undefined ||
      parsedDebt !== undefined;

    if (!hasAnyNewFigure) return null;

    return {
      documentNumber: toEnglishDigits(newDocNumber).trim(),
      issueDate:
        selectedAction === 'art238_agree' ? newIssueDate : actionDate,
      notificationDate:
        selectedAction === 'art238_agree' ? newNotificationDate : actionDate,
      dueDate:
        selectedAction === 'art238_agree' ? newDueDate : finalDueDate,
      amountRials: parsedDebt ?? parsedAssessed ?? 0,
      taxableIncomeRials: parsedIncome,
      article105IncentiveRials: parsedIncentive,
      assessedTaxRials: parsedAssessed,
      taxPenaltiesRials: parsedPenalties,
      taxExemptionRials: parsedExemption,
      paidTaxRials: parsedPaid,
      goodComplianceRewardRials: parsedReward,
      taxDebtRials: parsedDebt,
      notes: actionNotes.trim(),
    };
  };

  const handleWorkflowFileChange = (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const err = validateAttachmentFile(file);
    if (err) {
      setError(err);
      e.target.value = '';
      return;
    }
    setError('');
    setSelectedFile(file);
  };

  const persistStageAttachment = async (
    stageLabel: string,
  ): Promise<AttachmentMeta | undefined> => {
    if (!selectedFile) return undefined;
    const attachmentId = createId('att');
    await saveAttachmentBlob(attachmentId, selectedFile);
    return {
      id: attachmentId,
      fileName: selectedFile.name,
      mimeType: selectedFile.type || 'application/octet-stream',
      size: selectedFile.size,
      uploadedAt: new Date().toISOString(),
      stageLabel,
    };
  };

  const isInviteForm =
    selectedAction === 'board_invite' ||
    selectedAction === 'board_reinvite' ||
    selectedAction === 'board_invite_reschedule_not_held' ||
    selectedAction === 'board_invite_reschedule_taxpayer';
  const isExpertForm =
    selectedAction === 'art238_expert' ||
    selectedAction === 'board_expert' ||
    selectedAction === 'divan_direct_accept_expert';
  const isAdjustedForm =
    selectedAction === 'art238_agree' ||
    selectedAction === 'board_verdict_adjust' ||
    selectedAction === 'divan_direct_verdict_adjust' ||
    selectedAction === 'art251_verdict_adjust';
  const isPureFinalSheetForm =
    selectedAction === 'accept_final' ||
    selectedAction === 'art238_disagree_final' ||
    selectedAction === 'primary_verdict_final';
  const mustIssueFinalOnBoardAppeal =
    boardAuthority === 'appeal' && selectedAction === 'board_verdict_adjust';

  const currentOption =
    availableActions.find((a) => a.id === selectedAction) ??
    availableActions[0];

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting || !currentOption) return;
    setError('');

    const cleanRef = toEnglishDigits(referenceNumber).trim();
    const cleanTime = toEnglishDigits(hearingTime).trim();
    const nowIso = new Date().toISOString();
    const eventId = createId('evt');

    // Validation per active form type
    if (isPureFinalSheetForm || mustIssueFinalOnBoardAppeal) {
      if (
        !parseJalaliString(finalIssueDate) ||
        !parseJalaliString(finalNotificationDate) ||
        !parseJalaliString(finalDueDate)
      ) {
        setError('لطفاً تاریخ‌های برگ قطعی را به‌صورت معتبر وارد کنید.');
        return;
      }
    }

    if (isInviteForm) {
      if (!cleanRef) {
        setError('لطفاً شماره ابلاغ دعوت‌نامه هیأت را وارد کنید.');
        return;
      }
      if (!parseJalaliString(actionDate) || !parseJalaliString(hearingDate)) {
        setError('لطفاً تاریخ ابلاغ دعوت‌نامه و تاریخ رسیدگی را معتبر وارد کنید.');
        return;
      }
      if (!cleanTime) {
        setError('لطفاً ساعت رسیدگی جلسه هیأت را وارد نمایید.');
        return;
      }
      if (
        selectedAction === 'board_invite_reschedule_taxpayer' &&
        !taxAdminApproved
      ) {
        setError('برای تجدید دعوت به درخواست مودی، تأیید موافقت سازمان امور مالیاتی الزامی است.');
        return;
      }
    } else if (isExpertForm) {
      if (!cleanRef || !expertName.trim()) {
        setError('لطفاً شماره قرار کارشناسی و نام کارشناس را وارد نمایید.');
        return;
      }
      if (!parseJalaliString(actionDate) || !parseJalaliString(dueDate)) {
        setError('لطفاً تاریخ ابلاغ قرار و مهلت پیگیری را معتبر انتخاب کنید.');
        return;
      }
    } else if (selectedAction === 'art238_agree') {
      if (
        !parseJalaliString(newIssueDate) ||
        !parseJalaliString(newNotificationDate) ||
        !parseJalaliString(newDueDate)
      ) {
        setError('لطفاً تاریخ‌های صدور، ابلاغ و مهلت برگ تشخیص جدید را وارد کنید.');
        return;
      }
    } else if (!isPureFinalSheetForm) {
      if (!parseJalaliString(actionDate)) {
        setError('لطفاً تاریخ ثبت / ابلاغ این مرحله را معتبر انتخاب کنید.');
        return;
      }
      const needsRef =
        selectedAction === 'board_verdict_confirm' ||
        selectedAction === 'board_verdict_adjust' ||
        selectedAction === 'supreme_remand' ||
        selectedAction === 'supreme_affirm' ||
        selectedAction === 'divan_remand' ||
        selectedAction === 'divan_affirm' ||
        selectedAction === 'divan_direct_verdict_confirm' ||
        selectedAction === 'divan_direct_verdict_adjust' ||
        selectedAction === 'art251_verdict_confirm' ||
        selectedAction === 'art251_verdict_adjust';
      if (needsRef && !cleanRef) {
        setError('لطفاً شماره رای / ابلاغیه این مرحله را وارد کنید.');
        return;
      }
    }

    let adjustedPayload: NewAssessmentPayload | null = null;
    if (isAdjustedForm) {
      adjustedPayload = buildAdjustedAssessmentPayload();
      if (!adjustedPayload) {
        setError('در حالت توافق یا تعدیل، حداقل یکی از ارقام جدید مالی را وارد کنید.');
        return;
      }
    }

    setIsSubmitting(true);
    try {
      const uploadedAttachment = await persistStageAttachment(
        currentOption.title,
      );

      const baseEvent = (
        stageId: WorkflowStageId,
        authorityLabel: string,
        outcomeSummary?: string,
      ): WorkflowEvent => ({
        id: eventId,
        stageId,
        title: currentOption.title,
        authorityLabel,
        date: isPureFinalSheetForm ? finalNotificationDate : actionDate,
        referenceNumber: cleanRef || (isPureFinalSheetForm ? toEnglishDigits(finalDocNumber).trim() : undefined),
        hearingDate: isInviteForm ? hearingDate : undefined,
        hearingTime: isInviteForm ? cleanTime : undefined,
        hearingLocation: isInviteForm ? hearingLocation.trim() || undefined : undefined,
        expertName: isExpertForm ? expertName.trim() : undefined,
        outcomeSummary,
        notes: actionNotes.trim() || undefined,
        attachment: uploadedAttachment,
        createdAt: nowIso,
      });

      let payload: WorkflowSubmissionPayload;

      switch (selectedAction) {
        case 'accept_final':
          payload = {
            action: 'accept_final',
            nextStage: 'finalized',
            nextStatus: 'برگ قطعی صادره',
            event: baseEvent('finalized', 'تمکین مودی', 'صدور برگ قطعی'),
            issueFinalSheet: {
              documentNumber: toEnglishDigits(finalDocNumber).trim(),
              issueDate: finalIssueDate,
              notificationDate: finalNotificationDate,
              dueDate: finalDueDate,
              sourceUpdateStatus: 'قبول برگ تشخیص و صدور برگ قطعی',
            },
            uploadedAttachment,
          };
          break;

        case 'art238_object':
          payload = {
            action: 'art238_object',
            nextStage: 'art238_objected',
            nextStatus: 'اعتراض ماده ۲۳۸ ق.م.م',
            article238ObjectionDate: actionDate,
            dueDateOverride: dueDate,
            event: baseEvent('art238_objected', 'ممیز کل (ماده ۲۳۸)'),
            uploadedAttachment,
          };
          break;

        case 'board_primary_direct':
        case 'art238_disagree_board':
          payload = {
            action: selectedAction,
            authority: 'primary',
            nextStage: 'board_primary_objected',
            nextStatus: 'عدم توافق - ثبت اعتراض به هیأت',
            boardObjectionDate: actionDate,
            dueDateOverride: dueDate,
            event: baseEvent(
              'board_primary_objected',
              AUTHORITY_LABEL.primary,
              selectedAction === 'art238_disagree_board'
                ? 'عدم توافق ماده ۲۳۸ و ارجاع به هیأت بدوی'
                : 'اعتراض مستقیم به هیأت بدوی',
            ),
            uploadedAttachment,
          };
          break;

        case 'art238_expert':
          payload = {
            action: 'art238_expert',
            nextStage: 'art238_expert_order',
            nextStatus: 'قرار کارشناسی مجدد ماده ۲۳۸',
            expertOrderNumber: cleanRef,
            expertOrderDate: actionDate,
            expertName: expertName.trim(),
            dueDateOverride: dueDate,
            event: baseEvent('art238_expert_order', 'ممیز کل (ماده ۲۳۸)'),
            uploadedAttachment,
          };
          break;

        case 'art238_agree':
          payload = {
            action: 'art238_agree',
            nextStage: 'initial_assessment',
            nextStatus: 'توافق ممیز کل - صدور برگ تشخیص جدید',
            newAssessment: adjustedPayload!,
            event: baseEvent(
              'initial_assessment',
              'ممیز کل (ماده ۲۳۸)',
              'توافق و صدور برگ تشخیص جدید',
            ),
            uploadedAttachment,
          };
          break;

        case 'art238_disagree_final':
          payload = {
            action: 'art238_disagree_final',
            nextStage: 'finalized',
            nextStatus: 'برگ قطعی صادره',
            event: baseEvent('finalized', 'ممیز کل (ماده ۲۳۸)', 'عدم توافق و صدور برگ قطعی'),
            issueFinalSheet: {
              documentNumber: toEnglishDigits(finalDocNumber).trim(),
              issueDate: finalIssueDate,
              notificationDate: finalNotificationDate,
              dueDate: finalDueDate,
              sourceUpdateStatus: 'عدم توافق - صدور برگ قطعی',
            },
            uploadedAttachment,
          };
          break;

        case 'board_invite':
        case 'board_reinvite':
        case 'board_invite_reschedule_not_held':
        case 'board_invite_reschedule_taxpayer': {
          const isRe =
            selectedAction === 'board_reinvite' ||
            currentStage.endsWith('_expert_reinvited');
          const nextStageMap: Record<BoardAuthority, WorkflowStageId> = {
            primary: isRe
              ? 'board_primary_expert_reinvited'
              : 'board_primary_invited',
            appeal: isRe
              ? 'board_appeal_expert_reinvited'
              : 'board_appeal_invited',
            parallel: isRe
              ? 'board_parallel_expert_reinvited'
              : 'board_parallel_invited',
          };
          const statusMap: Record<BoardAuthority, TaxCaseWorkflowStatus> = {
            primary: isRe
              ? 'ابلاغ دعوت مجدد هیات بدوی (پس از قرار)'
              : 'ابلاغ دعوت به هیات بدوی',
            appeal: isRe
              ? 'ابلاغ دعوت مجدد هیات تجدیدنظر (پس از قرار)'
              : 'ابلاغ دعوت به هیات تجدیدنظر',
            parallel: isRe
              ? 'ابلاغ دعوت مجدد هیات همعرض (پس از قرار)'
              : 'ابلاغ دعوت به هیات همعرض',
          };
          const outcomeNote =
            selectedAction === 'board_invite_reschedule_not_held'
              ? 'ابلاغ مجدد (عدم برگزاری جلسه قبلی)'
              : selectedAction === 'board_invite_reschedule_taxpayer'
                ? 'تجدید دعوت به درخواست مودی (با موافقت سازمان امور مالیاتی)'
                : undefined;
          payload = {
            action: selectedAction,
            authority: boardAuthority,
            nextStage: nextStageMap[boardAuthority],
            nextStatus: statusMap[boardAuthority],
            boardInviteNumber: cleanRef,
            boardInviteNotificationDate: actionDate,
            boardHearingDate: hearingDate,
            boardHearingTime: cleanTime,
            boardHearingLocation: hearingLocation.trim() || undefined,
            dueDateOverride: hearingDate,
            event: baseEvent(
              nextStageMap[boardAuthority],
              AUTHORITY_LABEL[boardAuthority],
              outcomeNote,
            ),
            uploadedAttachment,
          };
          break;
        }

        case 'board_expert': {
          const nextStageMap: Record<BoardAuthority, WorkflowStageId> = {
            primary: 'board_primary_expert_order',
            appeal: 'board_appeal_expert_order',
            parallel: 'board_parallel_expert_order',
          };
          const statusMap: Record<BoardAuthority, TaxCaseWorkflowStatus> = {
            primary: 'ابلاغ رای هیات - اجرای قرار کارشناسی',
            appeal: 'قرار کارشناسی هیات تجدیدنظر',
            parallel: 'قرار کارشناسی هیات همعرض',
          };
          payload = {
            action: 'board_expert',
            authority: boardAuthority,
            nextStage: nextStageMap[boardAuthority],
            nextStatus: statusMap[boardAuthority],
            expertOrderNumber: cleanRef,
            expertOrderDate: actionDate,
            expertName: expertName.trim(),
            dueDateOverride: dueDate,
            event: baseEvent(
              nextStageMap[boardAuthority],
              AUTHORITY_LABEL[boardAuthority],
            ),
            uploadedAttachment,
          };
          break;
        }

        case 'board_verdict_confirm':
        case 'board_verdict_adjust': {
          const isAdj = selectedAction === 'board_verdict_adjust';
          if (boardAuthority === 'primary') {
            const st: TaxCaseWorkflowStatus = isAdj
              ? 'رای هیات بدوی - تعدیل برگ تشخیص'
              : 'رای هیات بدوی - تایید عینی برگ تشخیص';
            payload = {
              action: selectedAction,
              authority: 'primary',
              nextStage: 'board_primary_verdict',
              nextStatus: st,
              boardVerdictNumber: cleanRef,
              boardVerdictDate: actionDate,
              dueDateOverride: dueDate,
              newAssessment: isAdj ? adjustedPayload! : undefined,
              applyAdjustmentInPlace: isAdj,
              event: baseEvent(
                'board_primary_verdict',
                AUTHORITY_LABEL.primary,
                isAdj ? 'تعدیل برگ تشخیص' : 'تایید عینی برگ تشخیص',
              ),
              uploadedAttachment,
            };
          } else if (boardAuthority === 'appeal') {
            const st: TaxCaseWorkflowStatus = isAdj
              ? 'رای هیات تجدیدنظر - تعدیل ارقام'
              : 'رای هیات تجدیدنظر - تایید عینی';
            payload = {
              action: selectedAction,
              authority: 'appeal',
              nextStage: 'finalized',
              nextStatus: 'برگ قطعی صادره',
              boardVerdictNumber: cleanRef,
              boardVerdictDate: actionDate,
              newAssessment: isAdj ? adjustedPayload! : undefined,
              issueFinalSheet: {
                documentNumber: toEnglishDigits(finalDocNumber).trim(),
                issueDate: finalIssueDate,
                notificationDate: finalNotificationDate,
                dueDate: finalDueDate,
                sourceUpdateStatus: st,
              },
              event: baseEvent(
                'finalized',
                AUTHORITY_LABEL.appeal,
                isAdj
                  ? 'تعدیل ارقام و صدور برگ قطعی'
                  : 'تایید عینی و صدور برگ قطعی',
              ),
              uploadedAttachment,
            };
          } else {
            const st: TaxCaseWorkflowStatus = isAdj
              ? 'رای هیات همعرض - تعدیل ارقام'
              : 'رای هیات همعرض - تایید عینی';
            payload = {
              action: selectedAction,
              authority: 'parallel',
              nextStage: 'board_parallel_verdict',
              nextStatus: st,
              boardVerdictNumber: cleanRef,
              boardVerdictDate: actionDate,
              dueDateOverride: dueDate,
              newAssessment: isAdj ? adjustedPayload! : undefined,
              applyAdjustmentInPlace: isAdj,
              parallelOrigin: taxCase.parallelOrigin,
              event: baseEvent(
                'board_parallel_verdict',
                AUTHORITY_LABEL.parallel,
                isAdj ? 'تعدیل ارقام در همعرض' : 'تایید عینی در همعرض',
              ),
              uploadedAttachment,
            };
          }
          break;
        }

        case 'primary_verdict_final':
          payload = {
            action: 'primary_verdict_final',
            nextStage: 'finalized',
            nextStatus: 'برگ قطعی صادره',
            event: baseEvent(
              'finalized',
              AUTHORITY_LABEL.primary,
              'عدم اعتراض به رای بدوی و صدور برگ قطعی',
            ),
            issueFinalSheet: {
              documentNumber: toEnglishDigits(finalDocNumber).trim(),
              issueDate: finalIssueDate,
              notificationDate: finalNotificationDate,
              dueDate: finalDueDate,
              sourceUpdateStatus:
                taxCase.workflowStatus || 'رای هیات بدوی - تایید عینی برگ تشخیص',
            },
            uploadedAttachment,
          };
          break;

        case 'appeal_object':
          payload = {
            action: 'appeal_object',
            authority: 'appeal',
            nextStage: 'board_appeal_objected',
            nextStatus: 'اعتراض به هیأت تجدیدنظر',
            boardObjectionDate: actionDate,
            dueDateOverride: dueDate,
            event: baseEvent('board_appeal_objected', AUTHORITY_LABEL.appeal),
            uploadedAttachment,
          };
          break;

        case 'parallel_finalize':
          payload = {
            action: 'parallel_finalize',
            nextStage: 'finalized',
            nextStatus: 'برگ قطعی صادره',
            event: baseEvent(
              'finalized',
              AUTHORITY_LABEL.parallel,
              'تثبیت و قطعیت رای همعرض',
            ),
            uploadedAttachment,
          };
          break;

        case 'supreme_object':
          payload = {
            action: 'supreme_object',
            nextStage: 'supreme_council_objected',
            nextStatus: 'اعتراض به شورای عالی مالیاتی',
            dueDateOverride: dueDate,
            event: baseEvent('supreme_council_objected', 'شورای عالی مالیاتی'),
            uploadedAttachment,
          };
          break;

        case 'supreme_remand':
          payload = {
            action: 'supreme_remand',
            authority: 'parallel',
            nextStage: 'board_parallel_objected',
            nextStatus: 'رای شورای عالی - نقض و ارجاع به همعرض',
            parallelOrigin: 'supreme_council',
            dueDateOverride: dueDate,
            event: baseEvent(
              'board_parallel_objected',
              'شورای عالی مالیاتی',
              'نقض رای و ارجاع به هیأت همعرض',
            ),
            uploadedAttachment,
          };
          break;

        case 'supreme_affirm':
          payload = {
            action: 'supreme_affirm',
            nextStage: 'closed_no_remand',
            nextStatus: 'رای شورای عالی - عدم نقض',
            event: baseEvent(
              'closed_no_remand',
              'شورای عالی مالیاتی',
              'عدم نقض (ابرام رای)',
            ),
            uploadedAttachment,
          };
          break;

        case 'divan_object':
          payload = {
            action: 'divan_object',
            nextStage: 'divan_objected',
            nextStatus: 'دادخواست به دیوان عدالت اداری',
            dueDateOverride: dueDate,
            event: baseEvent('divan_objected', 'دیوان عدالت اداری'),
            uploadedAttachment,
          };
          break;

        case 'divan_remand':
          payload = {
            action: 'divan_remand',
            authority: 'parallel',
            nextStage: 'board_parallel_objected',
            nextStatus: 'رای دیوان عدالت - نقض و ارجاع به همعرض',
            parallelOrigin: 'divan',
            dueDateOverride: dueDate,
            event: baseEvent(
              'board_parallel_objected',
              'دیوان عدالت اداری',
              'نقض در دیوان و ارجاع به هیأت همعرض',
            ),
            uploadedAttachment,
          };
          break;

        case 'divan_affirm':
          payload = {
            action: 'divan_affirm',
            nextStage: 'closed_no_remand',
            nextStatus: 'رای دیوان عدالت - عدم نقض',
            event: baseEvent(
              'closed_no_remand',
              'دیوان عدالت اداری',
              'عدم نقض (رد شکایت)',
            ),
            uploadedAttachment,
          };
          break;

        case 'divan_direct_request':
          payload = {
            action: 'divan_direct_request',
            nextStage: 'divan_direct_requested',
            nextStatus: 'شکایت مجدد دیوان - درخواست رای مستقیم',
            dueDateOverride: dueDate,
            event: baseEvent(
              'divan_direct_requested',
              'دیوان عدالت اداری',
              'شکایت مجدد و درخواست صدور رای مستقیم',
            ),
            uploadedAttachment,
          };
          break;

        case 'divan_direct_accept_expert':
          payload = {
            action: 'divan_direct_accept_expert',
            nextStage: 'divan_direct_expert_order',
            nextStatus: 'ارجاع به کارشناس رسمی دیوان عدالت',
            expertOrderNumber: cleanRef,
            expertOrderDate: actionDate,
            expertName: expertName.trim(),
            dueDateOverride: dueDate,
            event: baseEvent(
              'divan_direct_expert_order',
              'دیوان عدالت اداری',
              'پذیرش و ارجاع به کارشناس رسمی',
            ),
            uploadedAttachment,
          };
          break;

        case 'divan_direct_reject':
          payload = {
            action: 'divan_direct_reject',
            nextStage: 'closed_no_remand',
            nextStatus: 'رای دیوان عدالت - عدم نقض',
            event: baseEvent(
              'closed_no_remand',
              'دیوان عدالت اداری',
              'عدم پذیرش درخواست رای مستقیم',
            ),
            uploadedAttachment,
          };
          break;

        case 'divan_direct_verdict_confirm':
        case 'divan_direct_verdict_adjust': {
          const isAdj = selectedAction === 'divan_direct_verdict_adjust';
          payload = {
            action: selectedAction,
            nextStage: 'finalized',
            nextStatus: 'رای مستقیم و نهایی دیوان عدالت اداری',
            boardVerdictNumber: cleanRef,
            boardVerdictDate: actionDate,
            newAssessment: isAdj ? adjustedPayload! : undefined,
            applyAdjustmentInPlace: isAdj,
            event: baseEvent(
              'finalized',
              'دیوان عدالت اداری',
              isAdj
                ? 'رای مستقیم دیوان با تعدیل ارقام'
                : 'رای مستقیم دیوان با تایید عینی',
            ),
            uploadedAttachment,
          };
          break;
        }

        case 'art251_object':
          payload = {
            action: 'art251_object',
            nextStage: 'art251_objected',
            nextStatus: 'اعتراض ماده ۲۵۱ مکرر ق.م.م',
            dueDateOverride: dueDate,
            event: baseEvent('art251_objected', 'هیأت ماده ۲۵۱ مکرر ق.م.م'),
            uploadedAttachment,
          };
          break;

        case 'art251_verdict_confirm':
        case 'art251_verdict_adjust': {
          const isAdj = selectedAction === 'art251_verdict_adjust';
          payload = {
            action: selectedAction,
            nextStage: 'finalized',
            nextStatus: 'رای نهایی هیات ماده ۲۵۱ مکرر',
            boardVerdictNumber: cleanRef,
            boardVerdictDate: actionDate,
            newAssessment: isAdj ? adjustedPayload! : undefined,
            applyAdjustmentInPlace: isAdj,
            event: baseEvent(
              'finalized',
              'هیأت ماده ۲۵۱ مکرر ق.م.م',
              isAdj ? 'رای نهایی ۲۵۱ مکرر با تعدیل' : 'رای نهایی ۲۵۱ مکرر (تایید)',
            ),
            uploadedAttachment,
          };
          break;
        }
      }

      onSubmit(payload);
    } catch {
      setError('ذخیره‌سازی فایل پیوست با خطا مواجه شد.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const prevDebt = taxCase.taxDebtRials ?? taxCase.amountRials;
  const newDebtNum = parseGroupedNumber(taxDebtInput);
  const debtDelta =
    newDebtNum !== undefined ? newDebtNum - prevDebt : undefined;

  const progressSteps = [
    'برگ تشخیص',
    'ماده ۲۳۸',
    'هیأت بدوی',
    'تجدیدنظر / همعرض',
    'شورا / دیوان / ۲۵۱ مکرر',
  ];

  const renderAttachmentBar = (label: string, compact = false) => (
    <div
      className={`rounded-xl border border-dashed border-[var(--p-border)] bg-[var(--p-surface-low)] flex items-center justify-between gap-2 ${
        compact ? 'px-2.5 py-1.5 min-h-[36px]' : 'px-3 py-1.5 min-h-[40px]'
      }`}
    >
      <div className="flex items-center gap-1.5 min-w-0">
        <Paperclip className="w-3.5 h-3.5 text-[var(--p-primary-text)] shrink-0" />
        <span className="text-[11px] font-bold text-[var(--p-text)] truncate">
          {label}
        </span>
      </div>
      <div className="flex items-center gap-1.5 shrink-0">
        {selectedFile ? (
          <>
            <span
              className="text-[11px] font-semibold text-[var(--p-primary-text)] max-w-[140px] sm:max-w-[200px] truncate"
              dir="ltr"
            >
              {selectedFile.name}
            </span>
            <button
              type="button"
              onClick={() => setSelectedFile(null)}
              className="p-1 rounded-lg text-[var(--p-error-text)] hover:bg-[var(--p-error-bg)] transition-colors"
              aria-label="حذف فایل پیوست"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </>
        ) : (
          <label className="cursor-pointer inline-flex items-center gap-1 rounded-lg bg-[var(--p-surface-card)] border border-[var(--p-border)] hover:border-[var(--p-primary)] px-2.5 py-1 text-[11px] font-bold text-[var(--p-text)] transition-colors whitespace-nowrap">
            <Upload className="w-3 h-3 text-[var(--p-primary-text)]" />
            <span>انتخاب سند (اختیاری)</span>
            <input
              type="file"
              accept="image/*,.pdf,.doc,.docx"
              onChange={handleWorkflowFileChange}
              className="sr-only"
            />
          </label>
        )}
      </div>
    </div>
  );

  const toneRingClass = (tone: ActionOption['tone'], active: boolean) => {
    if (!active) {
      return 'border-[var(--p-border)] hover:border-[var(--p-primary)]/50 bg-[var(--p-surface-card)]';
    }
    if (tone === 'rose')
      return 'border-[var(--p-error)] bg-[var(--p-error-bg)] ring-2 ring-[var(--p-error)]/25';
    return 'border-[var(--p-primary)] bg-[var(--p-surface-container)] ring-2 ring-[var(--p-primary)]/20';
  };

  const toneIconClass = (tone: ActionOption['tone'], active: boolean) => {
    if (!active)
      return 'bg-[var(--p-surface-low)] text-[var(--p-primary-text)]';
    if (tone === 'rose') return 'bg-rose-600 text-white';
    return 'bg-[var(--p-primary)] text-[var(--p-on-primary)]';
  };

  return (
    <div
      ref={dialogRef}
      tabIndex={-1}
      className="fixed inset-0 z-[55] w-screen h-dvh bg-[var(--p-bg)] flex flex-col overflow-hidden focus:outline-none"
      role="dialog"
      aria-modal="true"
      aria-label="فرم مرحله‌محور تعیین وضعیت پرونده مالیاتی"
    >
      {/* Compact Header */}
      <header className="shrink-0 bg-[var(--p-surface-card)] border-b border-[var(--p-border)] px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-[var(--p-primary)] flex items-center justify-center shrink-0">
            <ArrowLeftRight className="w-4 h-4 text-[var(--p-on-primary)]" />
          </div>
          <div className="flex flex-wrap items-baseline gap-x-2 min-w-0">
            <h2 className="text-xs sm:text-sm font-extrabold text-[var(--p-text)] truncate">
              پیگیری مرحله‌ای پرونده مالیاتی
            </h2>
            <span className="hidden sm:inline text-[var(--p-border)]">
              |
            </span>
            <span className="text-[11px] font-medium text-[var(--p-text-muted)] truncate">
              {businessName} ·{' '}
              <span className="font-semibold text-[var(--p-primary-text)]">
                سال {toPersianDigits(taxCase.fiscalYear)} · {taxCase.taxType}
                {taxCase.season ? ` (فصل ${taxCase.season})` : ''}
              </span>
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {onOpenSpecialistReferral && (
            <SpecialistReferralButton
              compact
              count={taxCase.specialistReferrals?.length ?? 0}
              onClick={() => onOpenSpecialistReferral(taxCase)}
            />
          )}
          {onRequestDeleteCase && (
            <button
              type="button"
              onClick={() => onRequestDeleteCase(taxCase)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--p-error)]/40 bg-[var(--p-error-bg)] px-3 text-xs font-semibold text-[var(--p-error-text)] hover:opacity-90 h-9 shrink-0 transition-opacity"
            >
              <Trash2 className="w-4 h-4" />
              <span className="hidden sm:inline">حذف پرونده</span>
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] px-3 text-xs font-semibold text-[var(--p-text)] hover:bg-[var(--p-surface-container)] h-9 shrink-0 transition-colors"
          >
            <X className="w-4 h-4" />
            <span>بستن</span>
          </button>
        </div>
      </header>

      {/* Main Single-Page Guided Workspace */}
      <form
        id="guided-workflow-form"
        onSubmit={handleConfirm}
        className="flex-1 overflow-y-auto overflow-x-hidden flex flex-col"
      >
        <div className="w-full max-w-[1400px] mx-auto flex-1 px-3 sm:px-5 lg:px-6 py-2.5 flex flex-col gap-2.5 min-h-0">
          {error && (
            <div className="shrink-0 rounded-xl bg-[var(--p-error-bg)] border border-[var(--p-error)]/40 px-3 py-1.5 text-xs font-semibold text-[var(--p-error-text)]">
              {error}
            </div>
          )}

          {/* BAND 1: Live Snapshot + 5-Stage Progress Bar + Preserved History Drawer */}
          <section className="shrink-0 rounded-2xl bg-[var(--p-surface-card)] border border-[var(--p-border)] px-3.5 py-2.5 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs min-w-0">
                <span className="inline-flex items-center gap-1.5 font-extrabold text-[var(--p-text)]">
                  <FileText className="w-3.5 h-3.5 text-[var(--p-primary-text)]" />
                  <span>{formatDocumentTitle(taxCase)}</span>
                </span>
                <span className="text-[11px] font-mono-num text-[var(--p-text-muted)]">
                  شماره:{' '}
                  {taxCase.documentNumber
                    ? toPersianDigits(taxCase.documentNumber)
                    : '—'}
                </span>
                <span className="text-[11px] font-bold text-[var(--p-primary-text)] tabular-nums">
                  بدهی فعلی: {formatRials(prevDebt)}
                </span>
                <span className="text-[11px] font-semibold text-[var(--p-warning-text)]">
                  وضعیت فعلی:{' '}
                  {taxCase.workflowStatus ||
                    (taxCase.documentType === 'برگ مطالبه'
                      ? 'برگ مطالبه اولیه'
                      : 'برگ تشخیص اولیه')}
                </span>
              </div>

              {existingHistory.length > 0 && (
                <button
                  type="button"
                  onClick={() => setHistoryOpen((v) => !v)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--p-border)] bg-[var(--p-surface-low)] px-2.5 py-1 text-[11px] font-bold text-[var(--p-text)] hover:border-[var(--p-primary)] transition-colors shrink-0"
                >
                  <History className="w-3.5 h-3.5 text-[var(--p-primary-text)]" />
                  <span>
                    {historyOpen
                      ? 'بستن سوابق'
                      : `مشاهده سوابق ثبت‌شده (${toPersianDigits(existingHistory.length)})`}
                  </span>
                </button>
              )}
            </div>

            {/* 5-Stage Legal Stepper */}
            <div className="grid grid-cols-5 gap-1.5 pt-1 border-t border-[var(--p-border)]">
              {progressSteps.map((label, idx) => {
                const done = idx < stepIndex;
                const current = idx === stepIndex;
                return (
                  <div
                    key={label}
                    className={`rounded-lg px-2 py-1 text-[10px] sm:text-[11px] flex items-center gap-1.5 truncate border ${
                      current
                        ? 'border-[var(--p-primary)] bg-[var(--p-surface-container)] text-[var(--p-text)] font-extrabold'
                        : done
                          ? 'border-[var(--p-border)] bg-[var(--p-surface-low)] text-[var(--p-text)] font-semibold'
                          : 'border-transparent bg-[var(--p-surface-low)]/50 text-[var(--p-text-muted)] opacity-70'
                    }`}
                  >
                    <span
                      className={`w-4 h-4 rounded-full text-[9px] flex items-center justify-center shrink-0 tabular-nums ${
                        current
                          ? 'bg-[var(--p-primary)] text-[var(--p-on-primary)]'
                          : done
                            ? 'bg-[var(--p-tertiary-bg)] text-[var(--p-tertiary-text)]'
                            : 'bg-[var(--p-border)] text-[var(--p-text-muted)]'
                      }`}
                    >
                      {done ? '✓' : toPersianDigits(idx + 1)}
                    </span>
                    <span className="truncate">{label}</span>
                  </div>
                );
              })}
            </div>

            {/* Preserved History Drawer (Never Lost!) */}
            {historyOpen && existingHistory.length > 0 && (
              <div className="rounded-xl bg-[var(--p-surface-low)] border border-[var(--p-border)] p-2.5 max-h-40 overflow-y-auto space-y-1.5">
                {existingHistory.map((evt, i) => (
                  <div
                    key={evt.id}
                    className="flex flex-wrap items-center justify-between gap-2 text-[11px] pb-1.5 last:pb-0 border-b last:border-b-0 border-[var(--p-border)]"
                  >
                    <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                      <span className="font-bold text-[var(--p-primary-text)] tabular-nums">
                        {toPersianDigits(i + 1)}.
                      </span>
                      <span className="font-bold text-[var(--p-text)]">
                        {evt.title}
                      </span>
                      <span className="text-[var(--p-border)]">·</span>
                      <span className="text-[var(--p-text-muted)]">
                        {evt.authorityLabel}
                      </span>
                      {evt.date && (
                        <span className="font-mono-num text-[var(--p-text-muted)]">
                          · {toPersianDigits(evt.date)}
                        </span>
                      )}
                      {evt.referenceNumber && (
                        <span className="font-mono-num text-[var(--p-text-muted)]">
                          · شماره {toPersianDigits(evt.referenceNumber)}
                        </span>
                      )}
                      {evt.hearingDate && (
                        <span className="font-mono-num text-[var(--p-warning-text)]">
                          · رسیدگی {toPersianDigits(evt.hearingDate)}
                          {evt.hearingTime
                            ? ` ساعت ${toPersianDigits(evt.hearingTime)}`
                            : ''}
                          {evt.hearingLocation ? ` (${evt.hearingLocation})` : ''}
                        </span>
                      )}
                      {evt.expertName && (
                        <span className="text-[var(--p-warning-text)]">
                          · کارشناس: {evt.expertName}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {evt.attachment && onPreviewAttachment && (
                        <button
                          type="button"
                          onClick={() => onPreviewAttachment(evt.attachment!)}
                          className="inline-flex items-center gap-1 text-[10px] font-bold text-[var(--p-primary-text)] hover:underline shrink-0"
                        >
                          <Eye className="w-3 h-3" />
                          <span>مشاهده سند</span>
                        </button>
                      )}
                      {onDeleteWorkflowEvent &&
                        !evt.id.startsWith('legacy_') &&
                        (confirmDeleteEventId === evt.id ? (
                          <div className="inline-flex items-center gap-1 rounded-lg bg-[var(--p-error-bg)] border border-[var(--p-error)]/40 px-2 py-0.5">
                            <AlertTriangle className="w-3 h-3 text-[var(--p-error-text)] shrink-0" />
                            <span className="text-[10px] font-semibold text-[var(--p-error-text)]">
                              حذف و بازگشت به مرحله قبل؟
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                onDeleteWorkflowEvent(taxCase.id, evt.id);
                                setConfirmDeleteEventId(null);
                              }}
                              className="rounded bg-rose-600 text-white px-1.5 py-0.5 text-[10px] font-bold"
                            >
                              تأیید
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteEventId(null)}
                              className="rounded border border-[var(--p-border)] bg-[var(--p-surface-card)] text-[var(--p-text)] px-1.5 py-0.5 text-[10px]"
                            >
                              لغو
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteEventId(evt.id)}
                            className="p-1 rounded text-[var(--p-text-muted)] hover:text-[var(--p-error-text)] hover:bg-[var(--p-error-bg)] transition-colors"
                            aria-label="حذف این اقدام از روند"
                            title="حذف این اقدام و بازگشت وضعیت"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* 12-Column Zero-Scroll Workspace (8 cols form / 4 cols live preview & checklist) */}
          <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-3 items-stretch min-h-0">
            <div className="lg:col-span-8 min-w-0 flex flex-col gap-2.5">
          {/* BAND 2: Next Valid Step Selector (State-Aware Cards) */}
          <section className="shrink-0 rounded-2xl bg-[var(--p-surface-card)] border border-[var(--p-border)] px-3.5 py-2.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-extrabold text-[var(--p-text)]">
                انتخاب اقدام مرحله بعدی
              </h3>
              <span className="text-[11px] text-[var(--p-text-muted)]">
                فقط گزینه‌های مجاز بر اساس وضعیت فعلی پرونده نمایش داده شده‌اند
              </span>
            </div>

            {availableActions.length === 0 ? (
              <p className="text-xs font-semibold text-[var(--p-text-muted)] py-2">
                این پرونده مختومه شده است و اقدام بعدی جدیدی برای آن وجود ندارد.
              </p>
            ) : (
              <div
                className={`grid grid-cols-1 gap-2 ${
                  availableActions.length === 1
                    ? 'sm:grid-cols-1'
                    : availableActions.length === 2
                      ? 'sm:grid-cols-2'
                      : availableActions.length === 3
                        ? 'sm:grid-cols-3'
                        : 'sm:grid-cols-2 lg:grid-cols-4'
                }`}
              >
                {availableActions.map((opt) => {
                  const active = selectedAction === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setSelectedAction(opt.id)}
                      className={`text-right rounded-xl border px-3 py-2 flex items-center gap-2.5 transition-all min-w-0 ${toneRingClass(opt.tone, active)}`}
                    >
                      <div
                        className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${toneIconClass(opt.tone, active)}`}
                      >
                        {opt.icon}
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-extrabold text-[var(--p-text)] truncate">
                          {opt.title}
                        </p>
                        <p className="text-[10px] text-[var(--p-text-muted)] truncate mt-0.5">
                          {opt.subtitle}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {/* BAND 3: Focused Inputs for Selected Step Only */}
          {availableActions.length > 0 && (
          <section className="flex-1 rounded-2xl bg-[var(--p-surface-card)] border border-[var(--p-border)] px-3.5 py-3 flex flex-col justify-between gap-2.5 min-h-0">
            {/* Case A: Pure Final Sheet Issuance */}
            {isPureFinalSheetForm && (
              <div className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-[var(--p-text-muted)] mb-1">
                      شماره برگ قطعی
                    </label>
                    <input
                      type="text"
                      value={finalDocNumber}
                      onChange={(e) => setFinalDocNumber(e.target.value)}
                      dir="ltr"
                      className="w-full rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] px-3 py-2 text-xs font-mono-num text-[var(--p-text)] focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]/40 focus:border-[var(--p-primary)] text-left min-h-[38px]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-[var(--p-text-muted)] mb-1">
                      تاریخ صدور برگ قطعی *
                    </label>
                    <JalaliDatePicker
                      compact
                      value={finalIssueDate}
                      onChange={setFinalIssueDate}
                      ariaLabel="تاریخ صدور برگ قطعی"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-[var(--p-text-muted)] mb-1">
                      تاریخ ابلاغ برگ قطعی *
                    </label>
                    <JalaliDatePicker
                      compact
                      value={finalNotificationDate}
                      onChange={(val) => {
                        setFinalNotificationDate(val);
                        syncPlus30(val, setFinalDueDate);
                      }}
                      ariaLabel="تاریخ ابلاغ برگ قطعی"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-[var(--p-text-muted)] mb-1">
                      آخرین مهلت پرداخت / اقدام *
                    </label>
                    <JalaliDatePicker
                      compact
                      popoverAlign="left"
                      value={finalDueDate}
                      onChange={setFinalDueDate}
                      ariaLabel="مهلت برگ قطعی"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 items-center">
                  <input
                    type="text"
                    value={actionNotes}
                    onChange={(e) => setActionNotes(e.target.value)}
                    placeholder="توضیحات این مرحله (اختیاری)..."
                    className="w-full rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] px-3 py-2 text-xs text-[var(--p-text)] placeholder:text-[var(--p-text-muted)]/70 focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]/40 focus:border-[var(--p-primary)] min-h-[40px]"
                  />
                  {renderAttachmentBar('پیوست اسکن برگ قطعی')}
                </div>
              </div>
            )}

            {/* Case B: Board Invite / Re-Invite (شماره ابلاغ، تاریخ ابلاغ، تاریخ، ساعت و مکان رسیدگی) */}
            {isInviteForm && (
              <div className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-bold text-[var(--p-text-muted)] mb-1">
                      شماره ابلاغ دعوت‌نامه *
                    </label>
                    <input
                      type="text"
                      value={referenceNumber}
                      onChange={(e) => setReferenceNumber(e.target.value)}
                      dir="ltr"
                      placeholder="مثلاً 1403-8821"
                      className="w-full rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] px-3 py-2 text-xs font-mono-num text-[var(--p-text)] placeholder:text-[var(--p-text-muted)]/70 focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]/40 focus:border-[var(--p-primary)] text-left min-h-[38px]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-[var(--p-text-muted)] mb-1">
                      تاریخ ابلاغ دعوت‌نامه *
                    </label>
                    <JalaliDatePicker
                      compact
                      value={actionDate}
                      onChange={setActionDate}
                      ariaLabel="تاریخ ابلاغ دعوت‌نامه"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-[var(--p-text-muted)] mb-1">
                      تاریخ جلسه رسیدگی *
                    </label>
                    <JalaliDatePicker
                      compact
                      value={hearingDate}
                      onChange={setHearingDate}
                      ariaLabel="تاریخ رسیدگی"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-[var(--p-text-muted)] mb-1">
                      ساعت رسیدگی *
                    </label>
                    <input
                      type="text"
                      value={hearingTime}
                      onChange={(e) => setHearingTime(e.target.value)}
                      dir="ltr"
                      placeholder="10:30"
                      className="w-full rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] px-3 py-2 text-xs font-mono-num text-[var(--p-text)] placeholder:text-[var(--p-text-muted)]/70 focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]/40 focus:border-[var(--p-primary)] text-left min-h-[38px]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-[var(--p-text-muted)] mb-1">
                      مکان رسیدگی
                    </label>
                    <input
                      type="text"
                      value={hearingLocation}
                      onChange={(e) => setHearingLocation(e.target.value)}
                      placeholder="مثلاً هیأت بدوی شعبه ۳ / اداره کل..."
                      className="w-full rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] px-3 py-2 text-xs text-[var(--p-text)] placeholder:text-[var(--p-text-muted)]/70 focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]/40 focus:border-[var(--p-primary)] min-h-[38px]"
                    />
                  </div>
                </div>
                {selectedAction === 'board_invite_reschedule_taxpayer' && (
                  <label className="flex items-center gap-2 rounded-xl border border-[var(--p-warning)]/40 bg-[var(--p-warning-bg)] px-3 py-2 text-xs font-bold text-[var(--p-warning-text)] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={taxAdminApproved}
                      onChange={(e) => setTaxAdminApproved(e.target.checked)}
                      className="accent-[var(--p-primary)]"
                    />
                    <span>
                      موافقت سازمان امور مالیاتی با درخواست تجدید جلسه مودی اخذ شده است *
                    </span>
                  </label>
                )}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 items-center">
                  <input
                    type="text"
                    value={actionNotes}
                    onChange={(e) => setActionNotes(e.target.value)}
                    placeholder="توضیحات دعوت‌نامه یا نکات جلسه (اختیاری)..."
                    className="w-full rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] px-3 py-2 text-xs text-[var(--p-text)] placeholder:text-[var(--p-text-muted)]/70 focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]/40 focus:border-[var(--p-primary)] min-h-[40px]"
                  />
                  {renderAttachmentBar('پیوست ابلاغیه دعوت به هیأت')}
                </div>
              </div>
            )}

            {/* Case C: Expert Order (238 / Board / Divan Official Expert) */}
            {isExpertForm && (
              <div className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-[var(--p-text-muted)] mb-1">
                      شماره ابلاغ قرار کارشناسی *
                    </label>
                    <input
                      type="text"
                      value={referenceNumber}
                      onChange={(e) => setReferenceNumber(e.target.value)}
                      dir="ltr"
                      placeholder="مثلاً 1403-419"
                      className="w-full rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] px-3 py-2 text-xs font-mono-num text-[var(--p-text)] placeholder:text-[var(--p-text-muted)]/70 focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]/40 focus:border-[var(--p-primary)] text-left min-h-[38px]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-[var(--p-text-muted)] mb-1">
                      تاریخ ابلاغ قرار *
                    </label>
                    <JalaliDatePicker
                      compact
                      value={actionDate}
                      onChange={setActionDate}
                      ariaLabel="تاریخ قرار کارشناسی"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-[var(--p-text-muted)] mb-1">
                      نام کارشناس / کارشناس رسمی *
                    </label>
                    <input
                      type="text"
                      value={expertName}
                      onChange={(e) => setExpertName(e.target.value)}
                      placeholder="نام و نام خانوادگی کارشناس"
                      className="w-full rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] px-3 py-2 text-xs text-[var(--p-text)] placeholder:text-[var(--p-text-muted)]/70 focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]/40 focus:border-[var(--p-primary)] min-h-[38px]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-[var(--p-text-muted)] mb-1">
                      مهلت پیگیری قرار *
                    </label>
                    <JalaliDatePicker
                      compact
                      popoverAlign="left"
                      value={dueDate}
                      onChange={setDueDate}
                      ariaLabel="مهلت پیگیری قرار"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 items-center">
                  <input
                    type="text"
                    value={actionNotes}
                    onChange={(e) => setActionNotes(e.target.value)}
                    placeholder="موضوع قرار کارشناسی یا مدارک مورد نیاز (اختیاری)..."
                    className="w-full rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] px-3 py-2 text-xs text-[var(--p-text)] placeholder:text-[var(--p-text-muted)]/70 focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]/40 focus:border-[var(--p-primary)] min-h-[40px]"
                  />
                  {renderAttachmentBar('پیوست ابلاغ قرار کارشناسی')}
                </div>
              </div>
            )}

            {/* Case D: Adjusted Figures Cockpit (238 Agreement / Board Adjust / Divan Direct Adjust / 251bis Adjust) */}
            {isAdjustedForm && (
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-extrabold text-[var(--p-primary-text)]">
                    ورود ارقام جدید تعدیل / توافق‌شده (ریال)
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyPreviousNumbers}
                    className="inline-flex items-center gap-1 rounded-lg border border-[var(--p-border)] bg-[var(--p-surface-low)] px-2.5 py-1 text-[11px] font-semibold text-[var(--p-text)] hover:border-[var(--p-primary)] transition-colors"
                  >
                    <Copy className="w-3 h-3" />
                    <span>کپی ارقام فعلی برای ویرایش</span>
                  </button>
                </div>

                {/* Metadata row */}
                {selectedAction === 'art238_agree' ? (
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
                    <div>
                      <label className="block text-[10px] font-bold text-[var(--p-text-muted)] mb-0.5">
                        شماره برگ تشخیص جدید
                      </label>
                      <input
                        type="text"
                        value={newDocNumber}
                        onChange={(e) => setNewDocNumber(e.target.value)}
                        dir="ltr"
                        className="w-full rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] text-[var(--p-text)] focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]/40 focus:border-[var(--p-primary)] px-2.5 py-1.5 text-xs font-mono-num text-left min-h-[34px]"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-[var(--p-text-muted)] mb-0.5">
                        تاریخ صدور جدید *
                      </label>
                      <JalaliDatePicker
                        compact
                        value={newIssueDate}
                        onChange={setNewIssueDate}
                        ariaLabel="تاریخ صدور جدید"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-[var(--p-text-muted)] mb-0.5">
                        تاریخ ابلاغ جدید *
                      </label>
                      <JalaliDatePicker
                        compact
                        value={newNotificationDate}
                        onChange={(val) => {
                          setNewNotificationDate(val);
                          syncPlus30(val, setNewDueDate);
                        }}
                        ariaLabel="تاریخ ابلاغ جدید"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-[var(--p-text-muted)] mb-0.5">
                        مهلت اقدام جدید *
                      </label>
                      <JalaliDatePicker
                        compact
                        popoverAlign="left"
                        value={newDueDate}
                        onChange={setNewDueDate}
                        ariaLabel="مهلت جدید"
                      />
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
                    <div>
                      <label className="block text-[10px] font-bold text-[var(--p-text-muted)] mb-0.5">
                        شماره رای *
                      </label>
                      <input
                        type="text"
                        value={referenceNumber}
                        onChange={(e) => setReferenceNumber(e.target.value)}
                        dir="ltr"
                        placeholder="شماره رای"
                        className="w-full rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] text-[var(--p-text)] placeholder:text-[var(--p-text-muted)]/70 focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]/40 focus:border-[var(--p-primary)] px-2.5 py-1.5 text-xs font-mono-num text-left min-h-[34px]"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-[var(--p-text-muted)] mb-0.5">
                        تاریخ ابلاغ رای *
                      </label>
                      <JalaliDatePicker
                        compact
                        value={actionDate}
                        onChange={(val) => {
                          setActionDate(val);
                          syncPlus30(val, setFinalDueDate);
                          syncPlus30(val, setDueDate);
                        }}
                        ariaLabel="تاریخ ابلاغ رای"
                      />
                    </div>
                    {mustIssueFinalOnBoardAppeal ? (
                      <>
                        <div>
                          <label className="block text-[10px] font-bold text-[var(--p-text-muted)] mb-0.5">
                            شماره برگ قطعی صادره
                          </label>
                          <input
                            type="text"
                            value={finalDocNumber}
                            onChange={(e) => setFinalDocNumber(e.target.value)}
                            dir="ltr"
                            className="w-full rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] text-[var(--p-text)] focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]/40 focus:border-[var(--p-primary)] px-2.5 py-1.5 text-xs font-mono-num text-left min-h-[34px]"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold text-[var(--p-text-muted)] mb-0.5">
                            مهلت برگ قطعی *
                          </label>
                          <JalaliDatePicker
                            compact
                            popoverAlign="left"
                            value={finalDueDate}
                            onChange={setFinalDueDate}
                            ariaLabel="مهلت برگ قطعی"
                          />
                        </div>
                      </>
                    ) : (
                      <div>
                        <label className="block text-[10px] font-bold text-[var(--p-text-muted)] mb-0.5">
                          آخرین مهلت اقدام
                        </label>
                        <JalaliDatePicker
                          compact
                          popoverAlign="left"
                          value={dueDate}
                          onChange={setDueDate}
                          ariaLabel="مهلت اقدام"
                        />
                      </div>
                    )}
                  </div>
                )}

                {/* 8 Financial Figures */}
                {mustIssueFinalOnBoardAppeal &&
                taxCase.taxType === 'مالیات بر عملکرد' ? (
                  <PerformanceFinalSheetForm
                    value={performanceFinalState}
                    onChange={handlePerformanceFinalChange}
                    showKpiBanner
                    autoPaidPrincipalRials={
                      autoFinalPayments.paidPrincipalRials
                    }
                    autoPaidPenaltyRials={autoFinalPayments.paidPenaltyRials}
                    showAutoPayments
                  />
                ) : (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <div>
                    <label className="block text-[10px] font-semibold text-[var(--p-text-muted)] mb-0.5 truncate">
                      درآمد مشمول مالیات
                    </label>
                    <FormattedNumberInput
                      compact
                      value={taxableIncomeInput}
                      onChange={setTaxableIncomeInput}
                      placeholder={
                        taxCase.taxableIncomeRials !== undefined
                          ? formatGroupedDigits(taxCase.taxableIncomeRials)
                          : '۰'
                      }
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-semibold text-[var(--p-text-muted)] mb-0.5 truncate">
                      مشوق تبصره ۷ ماده ۱۰۵
                    </label>
                    <FormattedNumberInput
                      compact
                      value={article105IncentiveInput}
                      onChange={setArticle105IncentiveInput}
                      placeholder={
                        taxCase.article105IncentiveRials !== undefined
                          ? formatGroupedDigits(
                              taxCase.article105IncentiveRials,
                            )
                          : '۰'
                      }
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-semibold text-[var(--p-text-muted)] mb-0.5 truncate">
                      مالیات متعلق
                    </label>
                    <FormattedNumberInput
                      compact
                      value={assessedTaxInput}
                      onChange={(v) => updateDebtComponent('assessed', v)}
                      placeholder={
                        taxCase.assessedTaxRials !== undefined
                          ? formatGroupedDigits(taxCase.assessedTaxRials)
                          : '۰'
                      }
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-semibold text-[var(--p-text-muted)] mb-0.5 truncate">
                      جرائم مالیاتی
                    </label>
                    <FormattedNumberInput
                      compact
                      value={taxPenaltiesInput}
                      onChange={(v) => updateDebtComponent('penalties', v)}
                      placeholder={
                        taxCase.taxPenaltiesRials !== undefined
                          ? formatGroupedDigits(taxCase.taxPenaltiesRials)
                          : '۰'
                      }
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-semibold text-[var(--p-text-muted)] mb-0.5 truncate">
                      بخشودگی مالیاتی
                    </label>
                    <FormattedNumberInput
                      compact
                      value={taxExemptionInput}
                      onChange={(v) => updateDebtComponent('exemption', v)}
                      placeholder={
                        taxCase.taxExemptionRials !== undefined
                          ? formatGroupedDigits(taxCase.taxExemptionRials)
                          : '۰'
                      }
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-semibold text-[var(--p-text-muted)] mb-0.5 truncate">
                      مالیات پرداختی
                    </label>
                    <FormattedNumberInput
                      compact
                      value={paidTaxInput}
                      onChange={(v) => updateDebtComponent('paid', v)}
                      placeholder="۰"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-semibold text-[var(--p-text-muted)] mb-0.5 truncate">
                      جوائز خوش‌حسابی
                    </label>
                    <FormattedNumberInput
                      compact
                      value={goodComplianceRewardInput}
                      onChange={(v) => updateDebtComponent('reward', v)}
                      placeholder="۰"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-[var(--p-primary-text)] mb-0.5 truncate">
                      بدهی مالیاتی نهایی
                      {debtDelta !== undefined && (
                        <span
                          className={`mr-1 font-mono-num ${
                            debtDelta <= 0
                              ? 'text-[var(--p-tertiary-text)]'
                              : 'text-[var(--p-error-text)]'
                          }`}
                        >
                          ({debtDelta <= 0 ? 'کاهش' : 'افزایش'})
                        </span>
                      )}
                    </label>
                    <FormattedNumberInput
                      compact
                      value={taxDebtInput}
                      onChange={(v) => {
                        setTaxDebtManualOverride(true);
                        setTaxDebtInput(v);
                      }}
                      placeholder={formatGroupedDigits(prevDebt)}
                      className="border-[var(--p-primary)] bg-[var(--p-surface-container)] font-bold"
                    />
                  </div>
                </div>
                )}

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-2 items-center">
                  <input
                    type="text"
                    value={actionNotes}
                    onChange={(e) => setActionNotes(e.target.value)}
                    placeholder="خلاصه رای / توافق (اختیاری)..."
                    className="w-full rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] px-3 py-1.5 text-xs text-[var(--p-text)] placeholder:text-[var(--p-text-muted)]/70 focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]/40 focus:border-[var(--p-primary)] min-h-[36px]"
                  />
                  {renderAttachmentBar('پیوست رای یا صورتجلسه', true)}
                </div>
              </div>
            )}

            {/* Case E: Standard Objection / Verdict Confirm / Remand / Affirm */}
            {!isPureFinalSheetForm &&
              !isInviteForm &&
              !isExpertForm &&
              !isAdjustedForm && (
                <div className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold text-[var(--p-text-muted)] mb-1">
                        {selectedAction.includes('verdict') ||
                        selectedAction.includes('remand') ||
                        selectedAction.includes('affirm')
                          ? 'تاریخ ابلاغ رای / تصمیم *'
                          : 'تاریخ ثبت اعتراض / دادخواست *'}
                      </label>
                      <JalaliDatePicker
                        compact
                        value={actionDate}
                        onChange={(val) => {
                          setActionDate(val);
                          syncPlus30(val, setDueDate);
                          syncPlus30(val, setFinalDueDate);
                        }}
                        ariaLabel="تاریخ اقدام مرحله"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-[var(--p-text-muted)] mb-1">
                        {selectedAction.includes('verdict') ||
                        selectedAction.includes('remand') ||
                        selectedAction.includes('affirm')
                          ? 'شماره رای / ابلاغیه *'
                          : 'شماره ثبت / کلاسه (اختیاری)'}
                      </label>
                      <input
                        type="text"
                        value={referenceNumber}
                        onChange={(e) => setReferenceNumber(e.target.value)}
                        dir="ltr"
                        placeholder="مثلاً 1403-9201"
                        className="w-full rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] px-3 py-2 text-xs font-mono-num text-[var(--p-text)] placeholder:text-[var(--p-text-muted)]/70 focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]/40 focus:border-[var(--p-primary)] text-left min-h-[38px]"
                      />
                    </div>

                    {mustIssueFinalOnBoardAppeal ? (
                      <>
                        <div>
                          <label className="block text-[11px] font-bold text-[var(--p-text-muted)] mb-1">
                            شماره برگ قطعی صادره
                          </label>
                          <input
                            type="text"
                            value={finalDocNumber}
                            onChange={(e) => setFinalDocNumber(e.target.value)}
                            dir="ltr"
                            className="w-full rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] text-[var(--p-text)] focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]/40 focus:border-[var(--p-primary)] px-3 py-2 text-xs font-mono-num text-left min-h-[38px]"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold text-[var(--p-text-muted)] mb-1">
                            مهلت برگ قطعی *
                          </label>
                          <JalaliDatePicker
                            compact
                            popoverAlign="left"
                            value={finalDueDate}
                            onChange={setFinalDueDate}
                            ariaLabel="مهلت برگ قطعی"
                          />
                        </div>
                      </>
                    ) : (
                      <div className="sm:col-span-2 lg:col-span-2">
                        <label className="block text-[11px] font-bold text-[var(--p-text-muted)] mb-1">
                          آخرین مهلت پیگیری / اقدام بعدی
                        </label>
                        <JalaliDatePicker
                          compact
                          popoverAlign="left"
                          value={dueDate}
                          onChange={setDueDate}
                          ariaLabel="مهلت پیگیری بعدی"
                        />
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 items-center">
                    <input
                      type="text"
                      value={actionNotes}
                      onChange={(e) => setActionNotes(e.target.value)}
                      placeholder="شرح خلاصه اقدام، مرجع یا توضیحات این مرحله (اختیاری)..."
                      className="w-full rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] px-3 py-2 text-xs text-[var(--p-text)] placeholder:text-[var(--p-text-muted)]/70 focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]/40 focus:border-[var(--p-primary)] min-h-[40px]"
                    />
                    {renderAttachmentBar(
                      `پیوست سند (${currentOption?.title ?? ''})`,
                    )}
                  </div>
                </div>
              )}

            {/* Footer Action Strip */}
            <div className="pt-2 border-t border-[var(--p-border)] flex items-center justify-between gap-3 shrink-0">
              <p className="text-[11px] text-[var(--p-text-muted)] truncate">
                تمام مراحل قبلی در سوابق پرونده حفظ شده و این مرحله به تاریخچه
                اضافه می‌شود.
              </p>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] text-xs font-semibold text-[var(--p-text)] hover:bg-[var(--p-surface-container)] min-h-[38px] transition-colors"
                >
                  انصراف
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[var(--p-primary)] hover:bg-[var(--p-primary-hover)] text-[var(--p-on-primary)] disabled:opacity-60 text-xs font-bold transition-colors min-h-[38px] whitespace-nowrap shadow-sm"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>
                    {isSubmitting ? 'در حال ثبت...' : 'ثبت مرحله و ادامه'}
                  </span>
                </button>
              </div>
            </div>
          </section>
          )}
            </div>

            {/* Left Column (4 cols): Dark Live Preview + Required Documents Checklist */}
            <aside className="lg:col-span-4 min-w-0 flex flex-col gap-2.5">
              {/* Live Dark Status & Effective Debt Preview */}
              <div className="rounded-2xl bg-[var(--p-sidebar-bg)] text-[var(--p-sidebar-text)] p-4 flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold text-[var(--p-sidebar-muted)]">
                    پیش‌نمایش زندهٔ مرحله جدید
                  </span>
                  <span className="px-2 py-0.5 rounded-md bg-[var(--p-sidebar-surface)] text-[var(--p-sidebar-text)] text-[10px] font-bold">
                    {currentOption?.title ?? 'مختومه'}
                  </span>
                </div>

                <div className="space-y-1">
                  <p className="text-[11px] text-[var(--p-sidebar-muted)]">
                    بدهی مؤثر فعلی پرونده
                  </p>
                  <p className="text-xl font-extrabold tabular-nums">
                    {formatRials(prevDebt)}
                  </p>
                </div>

                <div className="pt-2.5 border-t border-[var(--p-sidebar-border)] grid grid-cols-2 gap-2 text-[11px]">
                  <div className="min-w-0">
                    <span className="block text-[var(--p-sidebar-muted)]">
                      وضعیت فعلی
                    </span>
                    <span className="block font-bold truncate mt-0.5">
                      {taxCase.workflowStatus || 'برگ اولیه'}
                    </span>
                  </div>
                  <div className="min-w-0">
                    <span className="block text-[var(--p-sidebar-muted)]">
                      مهلت / پیگیری
                    </span>
                    <span className="block font-bold font-mono-num tabular-nums truncate mt-0.5">
                      {toPersianDigits(
                        isPureFinalSheetForm ? finalDueDate : dueDate,
                      ) || '—'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Required Documents Checklist for Selected Stage */}
              <div className="flex-1 rounded-2xl bg-[var(--p-surface-card)] border border-[var(--p-border)] p-3.5 flex flex-col gap-2.5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-extrabold text-[var(--p-text)] flex items-center gap-1.5">
                    <FileCheck2 className="w-4 h-4 text-[var(--p-primary-text)] shrink-0" />
                    <span>چک‌لیست مدارک مورد نیاز</span>
                  </h3>
                  <span className="text-[10px] font-semibold text-[var(--p-text-muted)]">
                    اختیاری
                  </span>
                </div>
                <ul className="space-y-1.5 text-xs">
                  {(selectedAction.includes('art238')
                    ? [
                        'تصویر ابلاغیه برگ تشخیص / مطالبه',
                        'لایحه دفاعیه مستند ماده ۲۳۸',
                        'مدارک و مستندات مالیاتی و دفاتر',
                        'کپی معرفی‌نامه یا وکالت‌نامه معتبر',
                      ]
                    : selectedAction.includes('invite')
                      ? [
                          'اصل یا اسکن دعوت‌نامه هیأت حل اختلاف',
                          'گزارش کارشناسی و لایحه جلسه رسیدگی',
                          'اسناد مثبته درآمد و هزینه‌ها',
                        ]
                      : selectedAction.includes('final') || isPureFinalSheetForm
                        ? [
                            'اسکن برگ قطعی صادره',
                            'رسید فیش پرداخت یا درخواست تقسیط',
                            'بررسی انطباق جرائم مواد ۱۹۰ و ۱۹۲',
                          ]
                        : selectedAction.includes('verdict') ||
                            selectedAction.includes('affirm') ||
                            selectedAction.includes('remand')
                          ? [
                              'تصویر کامل رای صادره و تاریخ ابلاغ',
                              'مقایسه ارقام رای با برگ تشخیص قبلی',
                              'بررسی مهلت اعتراض به مرحله بعد',
                            ]
                          : [
                              'تصویر ابلاغیه یا مکاتبه رسمی ثبت‌شده',
                              'گواهی شماره ثبت دبیرخانه / کد رهگیری',
                              'یادداشت و جمع‌بندی مستندات این مرحله',
                            ]
                  ).map((docItem, idx) => {
                    const key = `${selectedAction}_${idx}`;
                    const checked = Boolean(checkedDocs[key]);
                    return (
                      <li key={key}>
                        <button
                          type="button"
                          onClick={() =>
                            setCheckedDocs((prev) => ({
                              ...prev,
                              [key]: !prev[key],
                            }))
                          }
                          className={`w-full rounded-xl border px-2.5 py-2 flex items-center gap-2 text-right transition-colors ${
                            checked
                              ? 'border-[var(--p-tertiary)]/40 bg-[var(--p-tertiary-bg)]/50 text-[var(--p-tertiary-text)] font-semibold'
                              : 'border-[var(--p-border)] bg-[var(--p-surface-low)] text-[var(--p-text)] hover:border-[var(--p-primary)]/40'
                          }`}
                        >
                          <CheckCircle2
                            className={`w-3.5 h-3.5 shrink-0 ${
                              checked
                                ? 'text-[var(--p-tertiary)]'
                                : 'text-[var(--p-text-muted)]/60'
                            }`}
                          />
                          <span className={`text-[11px] leading-snug ${checked ? 'line-through opacity-80' : ''}`}>
                            {docItem}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </aside>
          </div>
        </div>
      </form>
    </div>
  );
};

export const CaseWorkflowModal: React.FC<CaseWorkflowModalProps> = (props) => {
  if (resolveCaseEngine(props.taxCase) === 'events' && props.onAppendEvent) {
    return (
      <EventsCaseWorkflowModal
        businessName={props.businessName}
        taxCase={props.taxCase}
        entityType={props.entityType}
        initialSelectedEventType={props.initialSelectedEventType}
        initialStepCursor={props.initialStepCursor}
        insertBeforeEventId={props.insertBeforeEventId}
        onClose={props.onClose}
        onAppendEvent={props.onAppendEvent}
        onInsertEventsBefore={props.onInsertEventsBefore}
        onUpdateEvent={props.onUpdateEvent}
        onVoidLastEvent={props.onVoidLastEvent}
        onDeleteCaseEventWithHierarchy={props.onDeleteCaseEventWithHierarchy}
        onRequestDeleteCase={props.onRequestDeleteCase}
        onPreviewAttachment={props.onPreviewAttachment}
        onOpenSpecialistReferral={props.onOpenSpecialistReferral}
      />
    );
  }
  return <LegacyCaseWorkflowModal {...props} />;
};
