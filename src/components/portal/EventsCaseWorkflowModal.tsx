import React, {useEffect, useMemo, useRef, useState} from 'react';
import {useModalAccessibility} from '../../hooks/useModalAccessibility';
import {createId} from '../../utils/ids';
import {
  AlertTriangle,
  BellRing,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Eye,
  FileText,
  History,
  Info,
  MoreHorizontal,
  Paperclip,
  RotateCcw,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  BOARD_LEVEL_LABELS,
  CASE_CLOSING_REASONS,
  DEADLINE_CONFIG,
  EVENT_ACTION_CATALOG,
  POST_FINAL_SHEET_CONFIG,
  STAGE_LEGAL_NOTES,
} from '../../config/stageFlowConfig';
import {
  FinancialFieldKey,
  getTaxTypeFormConfig,
} from '../../config/taxCaseFormConfig';
import {
  AttachmentMeta,
  BoardInviteRescheduleKind,
  CaseClosingReason,
  CaseEventType,
  CaseObjectorParty,
  DivanResidencyType,
  EntityType,
  TaxCase,
  TaxCaseEvent,
  Article169FinalSheetBreakdown,
  SalaryFinalSheetBreakdown,
  TaxCaseNumbersSnapshot,
  WithholdingFinalSheetBreakdown,
} from '../../types/tax';
import {
  buildPerformanceFinalFormState,
  computePerformanceFinalForm,
  PerformanceFinalFormState,
  performanceFinalFormToBreakdown,
  PerformanceFinalSheetForm,
} from './PerformanceFinalSheetForm';
import {computeAutoArticle190Penalty} from '../../utils/article190';
import {formatDocumentTitle} from '../../utils/caseChains';
import {
  recomputeOtherPenalties,
  sumPenaltyBreakdown,
} from '../../utils/performancePenalties';
import {
  calculateFiguresWithFormula,
  CaseEventUpdateResult,
  CaseEventValidationInput,
  DerivedTaxCaseState,
  deriveTaxCaseState,
  getCaseEventDisplayTitle,
  inspectEventDeletionImpact,
  validateCaseEventInput,
} from '../../utils/caseLifecycle';
import {
  addDaysToJalali,
  addDeadlineDays,
  addMonthsToJalaliString,
  formatRials,
  formatRialsInWords,
  getTodayJalali,
  getTodayJalaliString,
  parseGroupedNumber,
  toEnglishDigits,
  toPersianDigits,
} from '../../utils/jalali';
import {saveAttachmentBlob, validateAttachmentFile} from '../../utils/storage';
import {FormattedNumberInput} from '../common/FormattedNumberInput';
import {JalaliDatePicker} from '../common/JalaliDatePicker';
import {SpecialistReferralButton} from './SpecialistReferralModal';

interface EventsCaseWorkflowModalProps {
  businessName: string;
  taxCase: TaxCase;
  entityType?: EntityType;
  initialSelectedEventType?: CaseEventType;
  initialStepCursor?: number;
  insertBeforeEventId?: string;
  onClose: () => void;
  onAppendEvent: (taxCaseId: string, newEvent: TaxCaseEvent) => void;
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
  onRequestDeleteCase?: (taxCase: TaxCase) => void;
  onPreviewAttachment?: (attachment: AttachmentMeta) => void;
  onOpenSpecialistReferral?: (taxCase: TaxCase) => void;
}

type FiguresInputMap = Record<FinancialFieldKey, string>;

interface StageQuestionOption {
  id: string;
  title: string;
  subtitle: string;
  badgeText?: string;
  eventType: CaseEventType;
  art238Outcome?:
    | 'agreement'
    | 'agreement_referral'
    | 'compliance'
    | 'disagreement';
  verdictOutcome?: 'confirm_as_is' | 'adjust';
  primaryPostVerdictChoice?: 'no_objection' | 'objection';
  supremeOutcome?: 'remand' | 'affirm';
  divanOutcome?: 'remand' | 'reject';
  directVerdictAccepted?: boolean;
  reinviteReasonKind?: BoardInviteRescheduleKind;
  executiveObjectionOutcome?: 'confirm' | 'cancel_adjust';
  previewText: string;
}

interface StageQuestionSpec {
  question: string;
  options: StageQuestionOption[];
}

function snapshotToInputs(snapshot: TaxCaseNumbersSnapshot): FiguresInputMap {
  const str = (v: number | undefined) => (v !== undefined ? String(v) : '0');
  return {
    taxableIncomeRials: str(snapshot.taxableIncomeRials),
    article105IncentiveRials: str(snapshot.article105IncentiveRials),
    assessedTaxRials: str(snapshot.assessedTaxRials),
    taxPenaltiesRials: str(snapshot.taxPenaltiesRials),
    taxExemptionRials: str(snapshot.taxExemptionRials),
    paidTaxRials: str(snapshot.paidTaxRials),
    goodComplianceRewardRials: str(snapshot.goodComplianceRewardRials),
  };
}

function inputsToValues(
  inputs: FiguresInputMap,
): Partial<Record<FinancialFieldKey, number>> {
  return {
    taxableIncomeRials: parseGroupedNumber(inputs.taxableIncomeRials) ?? 0,
    article105IncentiveRials:
      parseGroupedNumber(inputs.article105IncentiveRials) ?? 0,
    assessedTaxRials: parseGroupedNumber(inputs.assessedTaxRials) ?? 0,
    taxPenaltiesRials: parseGroupedNumber(inputs.taxPenaltiesRials) ?? 0,
    taxExemptionRials: parseGroupedNumber(inputs.taxExemptionRials) ?? 0,
    paidTaxRials: parseGroupedNumber(inputs.paidTaxRials) ?? 0,
    goodComplianceRewardRials:
      parseGroupedNumber(inputs.goodComplianceRewardRials) ?? 0,
  };
}

type WithholdingFinalFieldKey =
  | 'payments'
  | 'tax'
  | 'p104'
  | 'p53'
  | 'p107'
  | 'pOther'
  | 'p199'
  | 'courtCost'
  | 'paidPrincipal'
  | 'paidPenalty';

type WithholdingFinalInputs = Record<WithholdingFinalFieldKey, string>;

function buildWithholdingFinalInputs(
  breakdown?: WithholdingFinalSheetBreakdown,
  fallbackFigures?: TaxCaseNumbersSnapshot,
): WithholdingFinalInputs {
  const str = (v: number | undefined) =>
    v !== undefined && v !== 0 ? String(v) : '';
  if (breakdown) {
    return {
      payments: str(breakdown.paymentsRials),
      tax: str(breakdown.taxRials),
      p104: str(breakdown.article104PenaltyRials),
      p53: str(breakdown.article53PenaltyRials),
      p107: str(breakdown.article107PenaltyRials),
      pOther: str(breakdown.otherPenaltiesRials),
      p199: str(breakdown.article199PenaltyRials),
      courtCost: str(breakdown.courtCostRials),
      paidPrincipal: str(breakdown.paidPrincipalRials),
      paidPenalty: str(breakdown.paidPenaltyRials),
    };
  }
  return {
    payments: fallbackFigures?.taxableIncomeRials
      ? String(fallbackFigures.taxableIncomeRials)
      : '',
    tax: fallbackFigures?.assessedTaxRials
      ? String(fallbackFigures.assessedTaxRials)
      : '',
    p104: '',
    p53: '',
    p107: '',
    pOther: fallbackFigures?.taxPenaltiesRials
      ? String(fallbackFigures.taxPenaltiesRials)
      : '',
    p199: '',
    courtCost: '',
    paidPrincipal: fallbackFigures?.paidTaxRials
      ? String(fallbackFigures.paidTaxRials)
      : '',
    paidPenalty: '',
  };
}

function computeWithholdingFinal(inputs: WithholdingFinalInputs) {
  const num = (v: string) => parseGroupedNumber(v) ?? 0;
  const payments = num(inputs.payments);
  const tax = num(inputs.tax);
  const p104 = num(inputs.p104);
  const p53 = num(inputs.p53);
  const p107 = num(inputs.p107);
  const pOther = num(inputs.pOther);
  const p199 = num(inputs.p199);
  const courtCost = num(inputs.courtCost);
  const paidPrincipal = num(inputs.paidPrincipal);
  const paidPenalty = num(inputs.paidPenalty);
  const totalAdditions = p104 + p53 + p107 + pOther + p199 + courtCost;
  const totalPaid = paidPrincipal + paidPenalty;
  const debt = Math.max(0, tax + totalAdditions - totalPaid);
  return {
    payments,
    tax,
    p104,
    p53,
    p107,
    pOther,
    p199,
    courtCost,
    paidPrincipal,
    paidPenalty,
    totalAdditions,
    totalPaid,
    debt,
  };
}

type SalaryFinalFieldKey =
  | 'taxBase'
  | 'assessedTax'
  | 'p197'
  | 'p199'
  | 'p199Delay'
  | 'courtCost'
  | 'paidPrincipal'
  | 'paidPenalty'
  | 'paidTax';

type SalaryFinalInputs = Record<SalaryFinalFieldKey, string>;

function buildSalaryFinalInputs(
  breakdown?: SalaryFinalSheetBreakdown,
  fallbackFigures?: TaxCaseNumbersSnapshot,
  fallbackCase?: TaxCase,
): SalaryFinalInputs {
  const str = (v: number | undefined) =>
    v !== undefined && v !== 0 ? String(v) : '';
  if (breakdown) {
    return {
      taxBase: str(breakdown.taxBaseRials),
      assessedTax: str(breakdown.assessedTaxRials),
      p197: str(breakdown.article197PenaltyRials),
      p199: str(breakdown.article199PenaltyRials),
      p199Delay: str(breakdown.article199DelayPenaltyRials),
      courtCost: str(breakdown.courtCostRials),
      paidPrincipal: str(breakdown.paidPrincipalRials),
      paidPenalty: str(breakdown.paidPenaltyRials),
      paidTax: str(breakdown.paidTaxRials),
    };
  }
  return {
    taxBase: fallbackFigures?.taxableIncomeRials
      ? String(fallbackFigures.taxableIncomeRials)
      : '',
    assessedTax: fallbackFigures?.assessedTaxRials
      ? String(fallbackFigures.assessedTaxRials)
      : '',
    p197: fallbackCase?.article197PenaltyRials
      ? String(fallbackCase.article197PenaltyRials)
      : '',
    p199: fallbackCase?.article199PenaltyRials
      ? String(fallbackCase.article199PenaltyRials)
      : '',
    p199Delay: '',
    courtCost: '',
    paidPrincipal: '',
    paidPenalty: '',
    paidTax: fallbackFigures?.paidTaxRials
      ? String(fallbackFigures.paidTaxRials)
      : '',
  };
}

function computeSalaryFinal(inputs: SalaryFinalInputs) {
  const num = (v: string) => parseGroupedNumber(v) ?? 0;
  const taxBase = num(inputs.taxBase);
  const assessedTax = num(inputs.assessedTax);
  const p197 = num(inputs.p197);
  const p199 = num(inputs.p199);
  const p199Delay = num(inputs.p199Delay);
  const courtCost = num(inputs.courtCost);
  const paidPrincipal = num(inputs.paidPrincipal);
  const paidPenalty = num(inputs.paidPenalty);
  const paidTax = num(inputs.paidTax);
  const totalAdditions = p197 + p199 + p199Delay + courtCost;
  const totalPaid = paidPrincipal + paidPenalty + paidTax;
  const debt = Math.max(0, assessedTax + totalAdditions - totalPaid);
  return {
    taxBase,
    assessedTax,
    p197,
    p199,
    p199Delay,
    courtCost,
    paidPrincipal,
    paidPenalty,
    paidTax,
    totalAdditions,
    totalPaid,
    debt,
  };
}

type Article169FinalRowKey =
  | 'noInvoiceIssued'
  | 'noEconomicCodeOnSaleInvoices'
  | 'noEconomicCodeOnPurchaseInvoices'
  | 'noEconomicCodeOnContracts'
  | 'usingOthersEconomicCode'
  | 'othersUsingOwnEconomicCode'
  | 'noTransactionListSubmitted';

type Article169FinalFieldKey =
  | Article169FinalRowKey
  | 'courtCost'
  | 'discount'
  | 'paidPrincipal'
  | 'paidPenalty';

type Article169FinalInputs = Record<Article169FinalFieldKey, string>;

const ARTICLE169_FINAL_ROWS: readonly {
  key: Article169FinalRowKey;
  label: string;
  percent: number;
}[] = [
  {key: 'noInvoiceIssued', label: 'عدم صدور صورتحساب فروش', percent: 2},
  {
    key: 'noEconomicCodeOnSaleInvoices',
    label:
      'عدم درج شماره اقتصادی مودی یا طرف معامله بر روی صورتحساب‌های فروش',
    percent: 2,
  },
  {
    key: 'noEconomicCodeOnPurchaseInvoices',
    label:
      'عدم درج شماره اقتصادی مودی یا طرف معامله بر روی صورتحساب‌های خرید',
    percent: 2,
  },
  {
    key: 'noEconomicCodeOnContracts',
    label: 'عدم درج شماره اقتصادی مودی بر روی قراردادها، اوراق و فرم‌ها',
    percent: 2,
  },
  {
    key: 'usingOthersEconomicCode',
    label: 'استفاده از شماره اقتصادی دیگران برای معاملات مودی',
    percent: 2,
  },
  {
    key: 'othersUsingOwnEconomicCode',
    label: 'استفاده از شماره اقتصادی مودی برای معاملات دیگران',
    percent: 2,
  },
  {
    key: 'noTransactionListSubmitted',
    label: 'عدم ارائه فهرست معاملات در موعد مقرر',
    percent: 1,
  },
];

function buildArticle169FinalInputs(
  breakdown?: Article169FinalSheetBreakdown,
  fallbackCase?: TaxCase,
): Article169FinalInputs {
  const str = (v: number | undefined) =>
    v !== undefined && v !== 0 ? String(v) : '';
  const empty = {} as Article169FinalInputs;
  for (const row of ARTICLE169_FINAL_ROWS) empty[row.key] = '';
  empty.courtCost = '';
  empty.discount = '';
  empty.paidPrincipal = '';
  empty.paidPenalty = '';
  if (breakdown) {
    empty.noInvoiceIssued = str(breakdown.noInvoiceIssuedRials);
    empty.noEconomicCodeOnSaleInvoices = str(
      breakdown.noEconomicCodeOnSaleInvoicesRials,
    );
    empty.noEconomicCodeOnPurchaseInvoices = str(
      breakdown.noEconomicCodeOnPurchaseInvoicesRials,
    );
    empty.noEconomicCodeOnContracts = str(
      breakdown.noEconomicCodeOnContractsRials,
    );
    empty.usingOthersEconomicCode = str(
      breakdown.usingOthersEconomicCodeRials,
    );
    empty.othersUsingOwnEconomicCode = str(
      breakdown.othersUsingOwnEconomicCodeRials,
    );
    empty.noTransactionListSubmitted = str(
      breakdown.noTransactionListSubmittedRials,
    );
    empty.courtCost = str(breakdown.courtCostRials);
    empty.discount = str(breakdown.discountRials);
    empty.paidPrincipal = str(breakdown.paidPrincipalRials);
    empty.paidPenalty = str(breakdown.paidPenaltyRials);
    return empty;
  }
  // پیش‌پر کردن از ریز برگ تشخیص (مبلغ معامله × درصد جریمه)
  const bd = fallbackCase?.article169Breakdown;
  if (bd) {
    for (const row of ARTICLE169_FINAL_ROWS) {
      const amount = bd[row.key]?.amountRials ?? 0;
      const penalty = Math.round((amount * row.percent) / 100);
      if (penalty > 0) empty[row.key] = String(penalty);
    }
  }
  return empty;
}

function computeArticle169Final(inputs: Article169FinalInputs) {
  const num = (v: string) => parseGroupedNumber(v) ?? 0;
  let penaltiesTotal = 0;
  const rowPenalties = {} as Record<Article169FinalRowKey, number>;
  for (const row of ARTICLE169_FINAL_ROWS) {
    const val = num(inputs[row.key]);
    rowPenalties[row.key] = val;
    penaltiesTotal += val;
  }
  const courtCost = num(inputs.courtCost);
  const discount = num(inputs.discount);
  const paidPrincipal = num(inputs.paidPrincipal);
  const paidPenalty = num(inputs.paidPenalty);
  const totalPaid = paidPrincipal + paidPenalty;
  const debt = Math.max(
    0,
    penaltiesTotal + courtCost - discount - totalPaid,
  );
  return {
    rowPenalties,
    penaltiesTotal,
    courtCost,
    discount,
    paidPrincipal,
    paidPenalty,
    totalPaid,
    debt,
  };
}


function buildStageSpec(
  derived: DerivedTaxCaseState,
  notificationType?: TaxCase['notificationType'],
): StageQuestionSpec {
  const allowedSet = new Set(derived.allowedActions.map((a) => a.eventType));
  const levelLabel = derived.boardLevel
    ? BOARD_LEVEL_LABELS[derived.boardLevel]
    : 'هیأت';

  switch (derived.stageId) {
    case 'assessment_notified': {
      const isLegalNotif = (notificationType ?? 'واقعی') === 'قانونی';
      return {
        question: 'وضعیت این برگ ابلاغ‌شده چیست؟',
        options: [
          {
            id: 'objection_238',
            title: 'اعتراض ماده ۲۳۸ ثبت کردم',
            subtitle: 'ورود به رسیدگی و توافق نزد ممیز کل (تا ۴۵ روز)',
            eventType: 'objection_238',
            previewText:
              'با ثبت، پرونده وارد مرحلهٔ «ماده ۲۳۸ (در حال رسیدگی)» می‌شود.',
          },
          {
            id: 'accept_assessment',
            title: 'برگ را پذیرفتم (تمکین)',
            subtitle: 'قبول ارقام برگ و انتظار صدور برگ قطعی',
            eventType: 'accept_assessment',
            previewText: 'با ثبت، پرونده به مرحلهٔ «منتظر برگ قطعی» می‌رود.',
          },
          {
            id: 'deadline_expired_no_action',
            title: 'مهلت گذشت و اقدامی نشد',
            subtitle: isLegalNotif
              ? 'ابلاغ قانونی است ← پرونده به هیأت بدوی ارجاع می‌شود'
              : 'ابلاغ واقعی است ← پرونده به مرحلهٔ برگ قطعی می‌رود',
            eventType: 'deadline_expired_no_action',
            previewText: isLegalNotif
              ? 'با ثبت، پرونده به «هیأت بدوی (منتظر دعوت)» می‌رود.'
              : 'با ثبت، پرونده به مرحلهٔ «منتظر برگ قطعی» می‌رود.',
          },
        ],
      };
    }

    case 'art238_pending':
      return {
        question: 'نتیجهٔ اعتراض ماده ۲۳۸ ق.م.م چه شد؟',
        options: [
          {
            id: 'art238_agreement',
            title: 'توافق شد',
            subtitle:
              'ارقام جدید را وارد می‌کنید، سپس برگ تشخیص اصلاحی وارد می‌شود سپس برگ قطعی صادر می‌شود',
            eventType: 'art238_result',
            art238Outcome: 'agreement',
            previewText:
              'با ثبت، پرونده به مرحلهٔ «در انتظار صدور برگ تشخیص یا مطالبه اصلاحی» می‌رود.',
          },
          {
            id: 'art238_agreement_referral',
            title: 'ارقام تعدیل شد، ولی توافق نهایی نشد',
            subtitle: 'ثبت ارقام جدید و ارجاع هم‌زمان به هیات بدوی',
            eventType: 'art238_result',
            art238Outcome: 'agreement_referral',
            previewText:
              'با ثبت، پرونده به «در انتظار صدور برگ تشخیص یا مطالبه اصلاحی» می‌رود و پس از ثبت برگ تشخیص اصلاحی، به «هیأت بدوی (منتظر دعوت)» ارجاع می‌شود.',
          },
          {
            id: 'art238_compliance',
            title: 'تمکین کردم',
            subtitle: 'برگ تشخیص را پذیرفتم، سپس برگ قطعی صادر می‌شود',
            eventType: 'art238_result',
            art238Outcome: 'compliance',
            previewText: 'با ثبت، پرونده به مرحلهٔ «منتظر برگ قطعی» می‌رود.',
          },
          {
            id: 'art238_disagreement',
            title: 'توافق نشد',
            subtitle: 'پرونده به هیأت بدوی می‌رود',
            eventType: 'art238_result',
            art238Outcome: 'disagreement',
            previewText:
              'با ثبت، پرونده به «هیأت بدوی (منتظر دعوت)» می‌رود.',
          },
          {
            id: 'art238_expert_order',
            title: 'قرار کارشناسی صادر شد',
            subtitle: 'ثبت قرار کارشناسی ماده ۲۳۸ (پرونده در همین مرحله می‌ماند)',
            eventType: 'art238_expert_order',
            previewText:
              'با ثبت قرار کارشناسی، پرونده در همین مرحلهٔ «ماده ۲۳۸» باقی می‌ماند.',
          },
        ],
      };

    case 'awaiting_final_sheet': {
      const isAmendedFinal = Boolean(
        derived.isAwaitingAmendedFinalSheet ||
          derived.hasArt251AdjustedAwaitingFinalSheet,
      );
      return {
        question: '',
        options: [
          {
            id: 'final_sheet_issued',
            title: isAmendedFinal ? 'ثبت برگ قطعی اصلاحی' : 'ثبت برگ قطعی',
            subtitle: 'شماره، تاریخ صدور، تاریخ ابلاغ و ارقام نهایی',
            eventType: 'final_sheet_issued',
            previewText: derived.hasArt251AdjustedAwaitingFinalSheet
              ? 'با ثبت برگ قطعی اصلاحی، می‌توانید پرونده را مختومه کنید یا به دیوان عدالت اداری شکایت نمایید (امکان شورای عالی و ماده ۲۵۱ مکرر مجدد وجود ندارد).'
              : isAmendedFinal
                ? 'با ثبت برگ قطعی اصلاحی، ارقام جدید به‌روزرسانی شده و می‌توانید اقدامات قانونی بعدی را ثبت یا پرونده را مختومه کنید.'
                : derived.hasParallelBoardAfterSupreme ||
                    derived.hasSupremeCouncilVisited
                  ? 'با ثبت برگ قطعی، دیگر امکان ارجاع مجدد به شورای عالی وجود ندارد؛ اما می‌توانید به دیوان عدالت اداری یا ماده ۲۵۱ مکرر اعتراض کنید یا پرونده را مختومه نمایید.'
                  : 'با ثبت، مهلت ۱ ماههٔ شکایت به شورای عالی و مهلت ۳/۶ ماههٔ دیوان عدالت فعال می‌شود.',
          },
        ],
      };
    }

    case 'board_primary_waiting_invite':
    case 'board_appeal_waiting_invite':
    case 'board_parallel_waiting_invite': {
      const isHearing = Boolean(derived.isPostExpertHearingPending);
      return {
        question: isHearing
          ? `دعوت‌نامهٔ جلسه استماع ${levelLabel} ابلاغ شد؟`
          : `دعوت‌نامهٔ ${levelLabel} ابلاغ شد؟`,
        options: [
          {
            id: 'board_invite',
            title: isHearing
              ? `ثبت جلسه استماع ${levelLabel}`
              : `ثبت دعوت به ${levelLabel}`,
            subtitle: isHearing
              ? 'تاریخ ابلاغ، تاریخ، ساعت و مکان جلسه استماع پس از قرار کارشناسی'
              : 'تاریخ ابلاغ، تاریخ و ساعت و مکان جلسهٔ رسیدگی',
            eventType: 'board_invite',
            previewText: isHearing
              ? `با ثبت، تاریخ جلسه استماع ${levelLabel} در تقویم و هشدارها ثبت می‌شود.`
              : `با ثبت، تاریخ جلسهٔ ${levelLabel} در تقویم و هشدارها ثبت می‌شود.`,
          },
        ],
      };
    }

    case 'board_primary_invited':
    case 'board_appeal_invited':
    case 'board_parallel_invited': {
      const isPrimary = derived.stageId === 'board_primary_invited';
      const isHearing = Boolean(derived.isCurrentBoardSessionHearing);
      return {
        question: isHearing
          ? `نتیجهٔ جلسه استماع ${levelLabel} چه شد؟`
          : `نتیجهٔ جلسهٔ ${levelLabel} چه شد؟`,
        options: [
          {
            id: 'board_confirm',
            title: 'رأی بر تأیید عین برگ صادر شد',
            subtitle: 'بدون تغییر در ارقام فعلی پرونده',
            eventType: 'board_verdict',
            verdictOutcome: 'confirm_as_is',
            previewText: isPrimary
              ? 'با ثبت، مهلت ۲۰ روزهٔ اعتراض به رأی هیأت بدوی محاسبه می‌شود.'
              : derived.stageId === 'board_parallel_invited' &&
                  derived.lastRemandOrigin === 'divan'
                ? 'با ثبت، بدون نیاز به صدور برگ قطعی اصلاحی، پرونده به مرحلهٔ «رأی هیأت هم‌عرض دیوان (تأیید عین برگ)» می‌رود و مهلت ۳ ماههٔ اعتراض هم‌عرض / رأی مستقیم (م ۶۳) فعال می‌شود.'
                : 'با ثبت، بدون نیاز به صدور برگ قطعی مجدد/اصلاحی، امکان شکایت به مراجع بعدی یا مختومه‌سازی فعال می‌شود.',
          },
          {
            id: 'board_adjust',
            title: 'رأی بر تعدیل ارقام صادر شد',
            subtitle: 'ثبت شماره رأی، تاریخ صدور و ابلاغ',
            eventType: 'board_verdict',
            verdictOutcome: 'adjust',
            previewText: isPrimary
              ? 'با ثبت، پرونده در انتظار صدور برگ تشخیص یا مطالبه اصلاحی قرار می‌گیرد.'
              : 'با ثبت، پرونده در انتظار صدور برگ قطعی اصلاحی قرار می‌گیرد (از این مرحله برگ تشخیص جدید صادر نمی‌شود).',
          },
          {
            id: 'board_expert_order',
            title: 'قرار کارشناسی صادر شد',
            subtitle: `صدور رأی اجرای قرار کارشناسی ${levelLabel} (نیاز به ابلاغ جلسه استماع)`,
            eventType: 'board_expert_order',
            previewText: `با ثبت قرار کارشناسی، پرونده آمادهٔ ثبت جلسه استماع ${levelLabel} می‌شود.`,
          },
          {
            id: 'board_reinvite_not_held',
            title: isHearing
              ? 'ابلاغ مجدد جلسه استماع (عدم برگزاری جلسه قبلی)'
              : 'ابلاغ مجدد دعوت (عدم برگزاری جلسه قبلی)',
            subtitle:
              'در صورت عدم برگزاری جلسه به هر دلیل (تعطیلی و...) و ابلاغ دعوت جدید',
            eventType: 'board_invite',
            reinviteReasonKind: 'session_not_held',
            previewText: isHearing
              ? `جلسه استماع ${levelLabel} مجدداً با تاریخ جدید تنظیم می‌شود.`
              : `جلسهٔ دعوت به ${levelLabel} مجدداً با تاریخ جدید تنظیم می‌شود.`,
          },
          {
            id: 'board_reinvite_taxpayer',
            title: isHearing
              ? 'تجدید جلسه استماع به درخواست مودی'
              : 'تجدید دعوت به درخواست مودی',
            subtitle: 'مشروط به موافقت سازمان امور مالیاتی با درخواست تجدید جلسه',
            eventType: 'board_invite',
            reinviteReasonKind: 'taxpayer_request',
            previewText: isHearing
              ? `پس از تأیید موافقت سازمان، تاریخ جدید جلسه استماع ${levelLabel} ثبت می‌شود.`
              : `پس از تأیید موافقت سازمان، تاریخ جدید دعوت به ${levelLabel} ثبت می‌شود.`,
          },
        ],
      };
    }

    case 'board_primary_verdict_issued':
      if (derived.isPostAmendedAssessment) {
        return {
          question: 'وضعیت پرونده پس از صدور برگ تشخیص اصلاحی چه شد؟',
          options: [
            {
              id: 'post_no_objection',
              title: 'بدون اعتراض (پذیرش رأی)',
              subtitle: 'انتقال به مرحلهٔ انتظار صدور برگ قطعی',
              eventType: 'board_primary_post_verdict',
              primaryPostVerdictChoice: 'no_objection',
              previewText: 'با ثبت، پرونده به مرحلهٔ «منتظر برگ قطعی» می‌رود.',
            },
            {
              id: 'post_objection',
              title: 'اعتراض به هیأت تجدیدنظر',
              subtitle: 'ثبت اعتراض توسط مودی یا اداره مالیاتی',
              eventType: 'board_primary_post_verdict',
              primaryPostVerdictChoice: 'objection',
              previewText:
                'با ثبت، پرونده به «هیأت تجدیدنظر (منتظر دعوت)» می‌رود.',
            },
            {
              id: 'case_closed',
              title: 'مختومه کردن پرونده',
              subtitle: 'بستن نهایی پرونده با انتخاب دلیل ختم',
              eventType: 'case_closed',
              previewText: 'با ثبت، پرونده در وضعیت «مختومه» بسته می‌شود.',
            },
          ],
        };
      }
      return {
        question: 'وضعیت پرونده پس از رأی هیأت بدوی چه شد؟',
        options: [
          {
            id: 'post_no_objection',
            title: 'بدون اعتراض (پذیرش رأی)',
            subtitle: 'انتقال به مرحلهٔ انتظار صدور برگ قطعی',
            eventType: 'board_primary_post_verdict',
            primaryPostVerdictChoice: 'no_objection',
            previewText: 'با ثبت، پرونده به مرحلهٔ «منتظر برگ قطعی» می‌رود.',
          },
          {
            id: 'post_objection',
            title: 'اعتراض به هیأت تجدیدنظر',
            subtitle: 'ثبت اعتراض توسط مودی یا اداره مالیاتی',
            eventType: 'board_primary_post_verdict',
            primaryPostVerdictChoice: 'objection',
            previewText:
              'با ثبت، پرونده به «هیأت تجدیدنظر (منتظر دعوت)» می‌رود.',
          },
        ],
      };

    case 'board_parallel_divan_confirmed': {
      const opts: StageQuestionOption[] = [];
      if (allowedSet.has('divan_recomplaint')) {
        opts.push({
          id: 'divan_recomplaint',
          title: 'اعتراض هم‌عرض / رأی مستقیم (م ۶۳)',
          subtitle:
            'اعتراض به رأی تأیید عین برگ هیأت هم‌عرض دیوان با درخواست رأی مستقیم ماده ۶۳',
          badgeText: 'ماده ۶۳',
          eventType: 'divan_recomplaint',
          previewText:
            'با ثبت، پرونده به مرحلهٔ «اعتراض هم‌عرض / رأی مستقیم (م ۶۳)» می‌رود؛ دیوان یا شکایت را رد می‌کند (بدون نیاز به برگ قطعی اصلاحی) یا رأی مستقیم بر تعدیل می‌دهد (نیاز به برگ قطعی اصلاحی).',
        });
      }
      if (allowedSet.has('art251_objection')) {
        opts.push({
          id: 'art251_objection',
          title: 'اعتراض ماده ۲۵۱ مکرر',
          subtitle: 'ثبت اعتراض فوق‌العاده (چون قبلاً به ۲۵۱ مکرر ارجاع نشده است)',
          badgeText: 'مجاز در این مرحله',
          eventType: 'art251_objection',
          previewText:
            'با ثبت، پرونده به مرحلهٔ «ماده ۲۵۱ مکرر (در حال رسیدگی)» می‌رود.',
        });
      } else if (allowedSet.has('art251_verdict')) {
        opts.push({
          id: 'art251_verdict',
          title: 'ثبت رأی نهایی ماده ۲۵۱ مکرر',
          subtitle: 'تکمیل اعتراض قبلی ماده ۲۵۱ مکرر با ثبت ارقام نهایی',
          badgeText: 'در حال رسیدگی',
          eventType: 'art251_verdict',
          previewText:
            'با ثبت، اعتراض ماده ۲۵۱ مکرر که قبلاً ثبت شده بود با ارقام نهایی تعیین تکلیف می‌شود.',
        });
      }
      if (allowedSet.has('case_closed')) {
        opts.push({
          id: 'case_closed',
          title: 'مختومه کردن پرونده',
          subtitle: 'پایان پیگیری و ثبت دلیل ختم پرونده',
          eventType: 'case_closed',
          previewText: 'با ثبت، پرونده در وضعیت «مختومه» بسته می‌شود.',
        });
      }
      return {
        question:
          'عین برگ در هیأت هم‌عرض دیوان تأیید شد (بدون نیاز به برگ قطعی اصلاحی). اقدام بعدی چیست؟',
        options: opts,
      };
    }

    case 'final_sheet_issued': {
      const opts: StageQuestionOption[] = [];
      if (allowedSet.has('supreme_complaint')) {
        opts.push({
          id: 'supreme_complaint',
          title: 'شکایت به شورای عالی مالیاتی',
          subtitle: 'ثبت شماره و تاریخ شکایت به شورا',
          badgeText:
            derived.art251TrackStatus === 'verdict_confirmed'
              ? 'مرحله بعدی'
              : 'مجاز از همین‌جا',
          eventType: 'supreme_complaint',
          previewText:
            'با ثبت، پرونده به مرحلهٔ «شورای عالی مالیاتی (در حال رسیدگی)» می‌رود.',
        });
      }
      if (allowedSet.has('case_closed')) {
        opts.push({
          id: 'case_closed',
          title: 'مختومه کردن پرونده',
          subtitle: 'پایان پیگیری و ثبت دلیل ختم پرونده',
          eventType: 'case_closed',
          previewText: 'با ثبت، پرونده در وضعیت «مختومه» بسته می‌شود.',
        });
      }
      if (allowedSet.has('divan_complaint')) {
        opts.push({
          id: 'divan_complaint',
          title: 'اعتراض به رأی قطعی مالیاتی (دیوان عدالت اداری)',
          subtitle:
            'شکایت به دیوان علیه برگ قطعی صادره (مهلت ۳ ماه مقیم داخل / ۶ ماه مقیم خارج)',
          badgeText: 'مجاز از همین‌جا',
          eventType: 'divan_complaint',
          previewText:
            'با ثبت، پرونده به مرحلهٔ «دیوان عدالت اداری (در حال رسیدگی)» می‌رود و نتیجه می‌تواند رد شکایت یا نقض و ارجاع به هیأت هم‌عرض باشد.',
        });
      }
      if (allowedSet.has('divan_recomplaint')) {
        opts.push({
          id: 'divan_recomplaint',
          title: 'اعتراض هم‌عرض / رأی مستقیم (م ۶۳)',
          subtitle:
            'اعتراض به رأی هیأت هم‌عرض با درخواست صدور رأی مستقیم طبق ماده ۶۳ دیوان',
          badgeText: 'ماده ۶۳',
          eventType: 'divan_recomplaint',
          previewText:
            'با ثبت، پرونده به مرحلهٔ «اعتراض هم‌عرض / رأی مستقیم (م ۶۳)» می‌رود؛ دیوان یا شکایت را رد می‌کند (بدون نیاز به برگ قطعی اصلاحی) یا رأی مستقیم بر تعدیل می‌دهد (نیاز به برگ قطعی اصلاحی).',
        });
      }
      if (allowedSet.has('art251_objection')) {
        opts.push({
          id: 'art251_objection',
          title: 'اعتراض ماده ۲۵۱ مکرر',
          subtitle: 'ثبت اعتراض فوق‌العاده نزد هیأت ماده ۲۵۱ مکرر',
          badgeText: 'مجاز از همین‌جا',
          eventType: 'art251_objection',
          previewText:
            'با ثبت، پرونده به مرحلهٔ «ماده ۲۵۱ مکرر (در حال رسیدگی)» می‌رود.',
        });
      } else if (allowedSet.has('art251_verdict')) {
        opts.push({
          id: 'art251_verdict',
          title: 'ثبت رأی نهایی ماده ۲۵۱ مکرر',
          subtitle: 'تکمیل اعتراض قبلی ماده ۲۵۱ مکرر با ثبت ارقام نهایی',
          badgeText: 'در حال رسیدگی',
          eventType: 'art251_verdict',
          previewText:
            'با ثبت، اعتراض ماده ۲۵۱ مکرر که قبلاً ثبت شده بود با ارقام نهایی مختومه می‌شود.',
        });
      }
      return {
        question: derived.canReappealToDivanAfterParallel
          ? 'تصمیم بعدی پس از برگ قطعی اصلاحی هیأت هم‌عرض دیوان چیست؟'
          : derived.hasSupremeCouncilAffirmed
            ? 'تصمیم بعدی پس از رأی عدم نقض شورای عالی مالیاتی چیست؟'
            : derived.hasParallelBoardAfterSupreme
              ? 'تصمیم بعدی پس از رأی هیأت هم‌عرض شورای عالی مالیاتی چیست؟'
              : 'تصمیم بعدی برای برگ قطعی چیست؟',
        options: opts,
      };
    }

    case 'supreme_council_pending':
      return {
        question: 'رأی شورای عالی مالیاتی چه شد؟',
        options: [
          {
            id: 'supreme_affirm',
            title: 'عدم نقض (تأیید رأی)',
            subtitle:
              'تأیید رأی قبلی و باز شدن امکان شکایت به دیوان عدالت اداری یا ماده ۲۵۱ مکرر',
            eventType: 'supreme_verdict',
            supremeOutcome: 'affirm',
            previewText:
              'با ثبت، پرونده به مرحلهٔ «برگ قطعی» برمی‌گردد و مهلت ۳ ماههٔ اعتراض اول دیوان عدالت اداری (و ماده ۲۵۱ مکرر در صورت طی نشدن قبلی) فعال می‌شود.',
          },
          {
            id: 'supreme_remand',
            title: 'نقض و ارجاع به هیأت همعرض حل اختلاف مالیاتی',
            subtitle:
              'بازگشت پرونده برای رسیدگی در هیأت همعرض حل اختلاف مالیاتی',
            eventType: 'supreme_verdict',
            supremeOutcome: 'remand',
            previewText:
              'با ثبت، پرونده به «هیأت همعرض حل اختلاف مالیاتی (منتظر دعوت)» می‌رود.',
          },
        ],
      };

    case 'divan_pending': {
      const opts: StageQuestionOption[] = [
        {
          id: 'divan_reject',
          title: 'رد شکایت (مختومه)',
          subtitle: derived.hasActiveArt251
            ? 'پایان رسیدگی دیوان و رفع توقف اعتراض ماده ۲۵۱ مکرر'
            : 'مختومه شدن پرونده در دیوان عدالت اداری',
          eventType: 'divan_verdict',
          divanOutcome: 'reject',
          previewText: derived.hasActiveArt251
            ? 'با ثبت، توقف اعتراض ماده ۲۵۱ مکرر برداشته شده و پرونده به مرحلهٔ «ماده ۲۵۱ مکرر (در حال رسیدگی)» منتقل می‌شود (امکان اعتراض ماده ۶۳ در کل پرونده قفل می‌شود).'
            : 'با ثبت، پرونده با دلیل «رد شد» مختومه می‌شود و امکان اعتراض ماده ۶۳ در کل پرونده قفل می‌شود (امکان اعتراض ماده ۲۵۱ مکرر همچنان محفوظ است).',
        },
        {
          id: 'divan_remand',
          title: 'نقض و ارجاع به هیأت همعرض حل اختلاف مالیاتی',
          subtitle:
            'ارسال پرونده برای رسیدگی مجدد در هیأت همعرض حل اختلاف مالیاتی',
          eventType: 'divan_verdict',
          divanOutcome: 'remand',
          previewText: derived.hasActiveArt251
            ? 'با ثبت، پرونده به «هیأت همعرض حل اختلاف مالیاتی (منتظر دعوت)» می‌رود و اعتراض ماده ۲۵۱ مکرر در حالت توقف باقی می‌ماند.'
            : 'با ثبت، پرونده به «هیأت همعرض حل اختلاف مالیاتی (منتظر دعوت)» می‌رود.',
        },
      ];
      if (allowedSet.has('art251_objection')) {
        opts.push({
          id: 'art251_objection_parallel',
          title: 'ثبت هم‌زمان اعتراض ماده ۲۵۱ مکرر',
          subtitle:
            'رسیدگی در هیأت ۲۵۱ مکرر تا تعیین تکلیف نهایی دیوان عدالت متوقف می‌ماند',
          badgeText: 'ثبت هم‌زمان',
          eventType: 'art251_objection',
          previewText:
            'اعتراض ماده ۲۵۱ مکرر در سوابق ثبت می‌شود؛ پرونده تا صدور رأی نهایی دیوان عدالت در همین مرحله باقی می‌ماند و سپس به ۲۵۱ مکرر ادامه می‌یابد.',
        });
      }
      return {
        question: 'رأی دیوان عدالت اداری چه شد؟',
        options: opts,
      };
    }

    case 'divan_recomplaint_pending': {
      const opts: StageQuestionOption[] = [
        {
          id: 'direct_reject',
          title: 'رد شکایت (مختومه)',
          subtitle: derived.hasActiveArt251
            ? 'پایان رسیدگی دیوان و رفع توقف اعتراض ماده ۲۵۱ مکرر'
            : 'بدون نیاز به صدور برگ قطعی اصلاحی',
          eventType: 'divan_direct_decision',
          directVerdictAccepted: false,
          previewText: derived.hasActiveArt251
            ? 'با ثبت، توقف اعتراض ماده ۲۵۱ مکرر برداشته شده و پرونده به مرحلهٔ «ماده ۲۵۱ مکرر (در حال رسیدگی)» منتقل می‌شود.'
            : 'با ثبت، پرونده بدون نیاز به صدور برگ قطعی اصلاحی با دلیل «رد شد» مختومه می‌شود.',
        },
        {
          id: 'direct_verdict_adjust',
          title: 'رأی مستقیم بر تعدیل',
          subtitle: 'انتقال به مرحلهٔ انتظار صدور برگ قطعی اصلاحی',
          eventType: 'divan_final_verdict',
          verdictOutcome: 'adjust',
          previewText:
            'با ثبت رأی مستقیم تعدیل دیوان عدالت اداری (ماده ۶۳)، پرونده به مرحلهٔ «منتظر صدور برگ قطعی اصلاحی» می‌رود.',
        },
        {
          id: 'direct_accept',
          title: 'ارجاع به کارشناس رسمی دیوان',
          subtitle:
            'در صورت نیاز دیوان به نظر کارشناس رسمی دادگستری پیش از رأی مستقیم تعدیل',
          eventType: 'divan_direct_decision',
          directVerdictAccepted: true,
          previewText:
            'با ثبت، مرحلهٔ بعدی «ارجاع به کارشناس رسمی دیوان» خواهد بود.',
        },
      ];
      if (allowedSet.has('art251_objection')) {
        opts.push({
          id: 'art251_objection_parallel',
          title: 'ثبت هم‌زمان اعتراض ماده ۲۵۱ مکرر',
          subtitle:
            'رسیدگی در هیأت ۲۵۱ مکرر تا تعیین تکلیف نهایی دیوان عدالت متوقف می‌ماند',
          badgeText: 'ثبت هم‌زمان',
          eventType: 'art251_objection',
          previewText:
            'اعتراض ماده ۲۵۱ مکرر در سوابق ثبت می‌شود؛ پرونده تا صدور رأی نهایی دیوان عدالت در همین مرحله باقی می‌ماند و سپس به ۲۵۱ مکرر ادامه می‌یابد.',
        });
      }
      return {
        question: 'نتیجهٔ اعتراض هم‌عرض / رأی مستقیم (ماده ۶۳) در دیوان چه شد؟',
        options: opts,
      };
    }

    case 'divan_official_expert_pending': {
      const opts: StageQuestionOption[] = [];
      if (derived.hasOfficialExpertRecorded) {
        opts.push({
          id: 'divan_official_expert',
          title: 'ارجاع / تمدید کارشناس رسمی دیوان',
          subtitle: 'ثبت تمدید مهلت یا ارجاع مجدد به کارشناس رسمی دادگستری',
          eventType: 'divan_official_expert',
          previewText:
            'با ثبت، ارجاع یا تمدید کارشناس رسمی جدید در پرونده ثبت می‌شود.',
        });
        opts.push({
          id: 'divan_final_verdict_confirm',
          title: 'تأیید عین',
          subtitle: derived.hasActiveArt251
            ? 'ثبت ارقام نهایی دیوان و رفع توقف اعتراض ماده ۲۵۱ مکرر'
            : 'ثبت ارقام نهایی و مختومه کردن پرونده',
          eventType: 'divan_final_verdict',
          verdictOutcome: 'confirm_as_is',
          previewText: derived.hasActiveArt251
            ? 'با ثبت، ارقام نهایی دیوان ثبت شده و پرونده برای ادامهٔ رسیدگی به «ماده ۲۵۱ مکرر» منتقل می‌شود.'
            : 'با ثبت، پرونده با ارقام نهایی به‌روزرسانی و مختومه می‌شود (امکان اعتراض ماده ۲۵۱ مکرر محفوظ است).',
        });
        opts.push({
          id: 'divan_final_verdict_adjust',
          title: 'تعدیل',
          subtitle: 'انتقال به مرحلهٔ انتظار صدور برگ قطعی اصلاحی',
          eventType: 'divan_final_verdict',
          verdictOutcome: 'adjust',
          previewText:
            'با ثبت رأی تعدیل دیوان عدالت اداری، پرونده به مرحلهٔ «منتظر صدور برگ قطعی اصلاحی» می‌رود تا ارقام جدید ثبت شوند.',
        });
      } else {
        opts.push({
          id: 'divan_official_expert',
          title: 'ثبت ارجاع به کارشناس رسمی دیوان',
          subtitle: 'نام کارشناس رسمی دادگستری و تاریخ ارجاع',
          eventType: 'divan_official_expert',
          previewText:
            'با ثبت، پرونده آمادهٔ ثبت رأی نهایی دیوان عدالت اداری می‌شود.',
        });
      }
      if (allowedSet.has('art251_objection')) {
        opts.push({
          id: 'art251_objection_parallel',
          title: 'ثبت هم‌زمان اعتراض ماده ۲۵۱ مکرر',
          subtitle:
            'رسیدگی در هیأت ۲۵۱ مکرر تا تعیین تکلیف نهایی دیوان عدالت متوقف می‌ماند',
          badgeText: 'ثبت هم‌زمان',
          eventType: 'art251_objection',
          previewText:
            'اعتراض ماده ۲۵۱ مکرر در سوابق ثبت می‌شود؛ پرونده تا صدور رأی نهایی دیوان عدالت در همین مرحله باقی می‌ماند و سپس به ۲۵۱ مکرر ادامه می‌یابد.',
        });
      }
      return {
        question: derived.hasOfficialExpertRecorded
          ? 'رأی نهایی دیوان عدالت اداری را ثبت کنید'
          : 'ارجاع به کارشناس رسمی دیوان را ثبت کنید',
        options: opts,
      };
    }

    case 'art251_pending': {
      const canFileSupremeNow = allowedSet.has('supreme_complaint');
      const opts: StageQuestionOption[] = [
        {
          id: 'art251_verdict_confirm',
          title: 'تأیید عین برگ قطعی',
          subtitle: canFileSupremeNow
            ? 'تأیید بدون تغییر ارقام — مرحله بعدی: اعتراض به شورای عالی مالیاتی'
            : 'تأیید رأی نهایی هیأت بدون تغییر در ارقام',
          eventType: 'art251_verdict',
          verdictOutcome: 'confirm_as_is',
          previewText: canFileSupremeNow
            ? 'با ذخیره، رأی تأیید عین ثبت شده و گزینهٔ «اعتراض به شورای عالی مالیاتی» به‌صورت خودکار به‌عنوان اقدام بعدی نمایش داده می‌شود.'
            : 'با ثبت، رأی تأیید عین ثبت شده و پرونده مختومه می‌شود.',
        },
        {
          id: 'art251_verdict_adjust',
          title: 'تعدیل مالیات (انتقال به برگ قطعی اصلاحی)',
          subtitle: 'انتقال به مرحلهٔ انتظار صدور برگ قطعی اصلاحی (بدون یادآور)',
          eventType: 'art251_verdict',
          verdictOutcome: 'adjust',
          previewText:
            'با ذخیره، پرونده به مرحلهٔ «منتظر صدور برگ قطعی اصلاحی» می‌رود تا ارقام جدید ثبت شوند.',
        },
      ];
      if (allowedSet.has('divan_complaint')) {
        opts.push({
          id: 'divan_complaint_parallel',
          title: 'ثبت هم‌زمان اعتراض به رأی قطعی مالیاتی (دیوان عدالت)',
          subtitle:
            'شکایت به دیوان علیه برگ قطعی؛ رسیدگی ۲۵۱ مکرر تا رأی دیوان متوقف می‌شود',
          badgeText: 'ثبت هم‌زمان',
          eventType: 'divan_complaint',
          previewText:
            'با ثبت، پرونده وارد دیوان عدالت اداری می‌شود و رسیدگی ماده ۲۵۱ مکرر تا تعیین تکلیف نهایی دیوان در حالت توقف باقی می‌ماند.',
        });
      }
      if (allowedSet.has('divan_recomplaint')) {
        opts.push({
          id: 'divan_recomplaint_parallel',
          title: 'ثبت هم‌زمان اعتراض هم‌عرض / رأی مستقیم (م ۶۳)',
          subtitle:
            'درخواست رأی مستقیم طبق ماده ۶۳؛ رسیدگی ۲۵۱ مکرر تا رأی دیوان متوقف می‌شود',
          badgeText: 'ماده ۶۳',
          eventType: 'divan_recomplaint',
          previewText:
            'با ثبت، پرونده وارد مرحلهٔ «اعتراض هم‌عرض / رأی مستقیم (م ۶۳)» می‌شود و رسیدگی ماده ۲۵۱ مکرر تا تعیین تکلیف نهایی دیوان متوقف می‌ماند.',
        });
      }
      if (canFileSupremeNow) {
        opts.push({
          id: 'supreme_complaint_parallel',
          title: 'هنوز رأی نیامده؛ می‌خواهم اعتراض به شورای عالی مالیاتی را ثبت کنم',
          subtitle:
            'ثبت زودهنگام شکایت به شورا پیش از انقضای مهلت ۱ ماهه؛ ۲۵۱ مکرر هم فعال می‌ماند',
          badgeText: 'پیش از اتمام مهلت',
          eventType: 'supreme_complaint',
          previewText:
            'با ثبت، پرونده وارد مرحلهٔ «شورای عالی مالیاتی» می‌شود و مسیر ماده ۲۵۱ مکرر نیز فعال باقی می‌ماند.',
        });
      }
      return {
        question: 'رأی هیأت ۲۵۱ مکرر چه بود؟',
        options: opts,
      };
    }

    case 'awaiting_amended_assessment':
      return {
        question: 'مشخصات برگ تشخیص یا مطالبه اصلاحی صادرشده را ثبت کنید',
        options: [
          {
            id: 'amended_assessment_issued',
            title: 'ثبت برگ تشخیص جدید (اصلاحی)',
            subtitle: 'شماره، تاریخ صدور، تاریخ ابلاغ و ارقام برگ تشخیص جدید',
            eventType: 'amended_assessment_issued',
            previewText: derived.pendingPrimaryHearingAfterAmended
              ? 'با ثبت، برگ تشخیص اصلاحی ثبت شده و پرونده به «هیأت بدوی (منتظر دعوت)» ارجاع می‌شود.'
              : derived.boardLevel === 'primary'
                ? 'با ثبت، برگ تشخیص اصلاحی ثبت شده و مهلت ۲۰ روزهٔ پذیرش یا اعتراض به رأی بدوی فعال می‌شود.'
                : 'با ثبت، برگ تشخیص اصلاحی روی پرونده ثبت شده و پرونده منتظر صدور برگ قطعی می‌شود.',
          },
        ],
      };

    case 'executive_order_active': {
      const opts: StageQuestionOption[] = [
        {
          id: 'objection_216_executive',
          title: 'اعتراض به عملیات اجرایی (ماده ۲۱۶)',
          subtitle: 'شکایت از عملیات اجرایی نزد هیأت حل اختلاف مالیاتی (خارج از نوبت)',
          badgeText: 'ماده ۲۱۶',
          eventType: 'objection_216_executive',
          previewText:
            'با ثبت، پرونده وارد مرحلهٔ «اعتراض ماده ۲۱۶ (در حال رسیدگی)» می‌شود.',
        },
        {
          id: 'installment_agreement',
          title: 'تنظیم قرارداد تقسیط رسمی (ماده ۱۶۷)',
          subtitle: 'ثبت مبلغ قسط، تعداد اقساط و تاریخ شروع',
          badgeText: 'ماده ۱۶۷',
          eventType: 'installment_agreement',
          previewText:
            'قرارداد تقسیط رسمی ثبت می‌شود و وضعیت عملیات اجرایی حفظ می‌گردد.',
        },
        {
          id: 'lift_seizure',
          title: 'رفع اثر / رفع توقیف اجرایی',
          subtitle: 'ثبت شماره و تاریخ نامه رفع توقیف یا رفع اثر اجرایی',
          eventType: 'lift_seizure',
          previewText:
            'رفع اثر / رفع توقیف اجرایی در سوابق پرونده ثبت می‌شود.',
        },
        {
          id: 'penalty_forgiveness_191',
          title: 'بخشودگی جرائم (ماده ۱۹۱)',
          subtitle: 'ثبت مبلغ جریمه بخشوده‌شده و کسر از بدهی',
          badgeText: 'ماده ۱۹۱',
          eventType: 'penalty_forgiveness_191',
          previewText:
            'مبلغ جریمه بخشوده‌شده ثبت و از بدهی مؤثر پرونده کسر می‌شود.',
        },
      ];
      if (allowedSet.has('case_closed')) {
        opts.push({
          id: 'case_closed',
          title: 'مختومه کردن پرونده',
          subtitle: 'پایان عملیات اجرایی و ثبت دلیل ختم پرونده',
          eventType: 'case_closed',
          previewText: 'با ثبت، پرونده در وضعیت «مختومه» بسته می‌شود.',
        });
      }
      return {
        question: 'اقدام بعدی برای عملیات اجرایی (برگ اجرایی) چیست؟',
        options: opts,
      };
    }

    case 'executive_216_pending':
      return {
        question: 'رأی هیأت در اعتراض به عملیات اجرایی (ماده ۲۱۶) چه شد؟',
        options: [
          {
            id: 'executive_verdict_216_confirm',
            title: 'تأیید عملیات اجرایی',
            subtitle: 'رد اعتراض ماده ۲۱۶ و ادامه عملیات اجرایی',
            eventType: 'executive_verdict_216',
            executiveObjectionOutcome: 'confirm',
            previewText:
              'با ثبت، پرونده به مرحلهٔ «برگ اجرایی صادره (در حال اجرا)» بازمی‌گردد.',
          },
          {
            id: 'executive_verdict_216_cancel_adjust',
            title: 'ابطال یا تعدیل عملیات اجرایی',
            subtitle: 'پذیرش اعتراض ماده ۲۱۶ و بازگشت به برگ قطعی (با امکان رفع توقیف یا مختومه‌سازی)',
            eventType: 'executive_verdict_216',
            executiveObjectionOutcome: 'cancel_adjust',
            previewText:
              'با ثبت، وضعیت اجرایی ابطال/تعدیل شده و پرونده به «برگ قطعی صادره» بازمی‌گردد.',
          },
          {
            id: 'installment_agreement',
            title: 'ثبت تقسیط رسمی (ماده ۱۶۷)',
            subtitle: 'ثبت هم‌زمان قرارداد تقسیط بدهی',
            badgeText: 'ماده ۱۶۷',
            eventType: 'installment_agreement',
            previewText:
              'قرارداد تقسیط ثبت می‌شود و رسیدگی ماده ۲۱۶ همچنان باز می‌ماند.',
          },
          {
            id: 'lift_seizure',
            title: 'ثبت رفع اثر / رفع توقیف اجرایی',
            subtitle: 'ثبت نامه رفع توقیف در جریان رسیدگی ماده ۲۱۶',
            eventType: 'lift_seizure',
            previewText:
              'رفع توقیف اجرایی ثبت می‌شود و رسیدگی ماده ۲۱۶ همچنان باز می‌ماند.',
          },
        ],
      };

    case 'closed':
    default:
      if (allowedSet.has('art251_objection')) {
        return {
          question:
            'آیا قصد ثبت اعتراض فوق‌العاده ماده ۲۵۱ مکرر دارید؟',
          options: [
            {
              id: 'art251_objection',
              title: 'اعتراض ماده ۲۵۱ مکرر',
              subtitle: 'ثبت اعتراض فوق‌العاده نزد هیأت ماده ۲۵۱ مکرر',
              badgeText: 'مجاز از همین‌جا',
              eventType: 'art251_objection',
              previewText:
                'با ثبت، پرونده به مرحلهٔ «ماده ۲۵۱ مکرر (در حال رسیدگی)» می‌رود.',
            },
          ],
        };
      }
      return {
        question: 'این پرونده مختومه شده است',
        options: [],
      };
  }
}

const FINAL_SHEET_EXECUTIVE_SHORTCUT_OPTIONS: Partial<
  Record<CaseEventType, StageQuestionOption>
> = {
  executive_order_issued: {
    id: 'executive_order_issued',
    title: 'صدور برگ اجرایی (ماده ۲۱۰)',
    subtitle: 'ثبت شماره، تاریخ صدور و مبلغ برگ اجرایی',
    badgeText: 'اجراییات',
    eventType: 'executive_order_issued',
    previewText:
      'با ثبت، پرونده وارد مرحلهٔ «برگ اجرایی صادره» می‌شود و امکان اعتراض ماده ۲۱۶، تقسیط و رفع توقیف فعال می‌گردد.',
  },
  installment_agreement: {
    id: 'installment_agreement',
    title: 'تقسیط رسمی بدهی (ماده ۱۶۷)',
    subtitle: 'ثبت مبلغ قسط، تعداد اقساط و تاریخ شروع',
    badgeText: 'ماده ۱۶۷',
    eventType: 'installment_agreement',
    previewText:
      'قرارداد تقسیط رسمی در سوابق پرونده ثبت می‌شود و مرحلهٔ فعلی تغییر نمی‌کند.',
  },
  penalty_forgiveness_191: {
    id: 'penalty_forgiveness_191',
    title: 'بخشودگی جرائم (ماده ۱۹۱)',
    subtitle: 'ثبت مبلغ جریمه بخشوده‌شده پس از قطعیت و کسر از بدهی',
    badgeText: 'ماده ۱۹۱',
    eventType: 'penalty_forgiveness_191',
    previewText:
      'مبلغ جریمه بخشوده‌شده ثبت و از بدهی مؤثر پرونده کسر می‌شود.',
  },
};

function findMatchingOptionId(
  options: StageQuestionOption[],
  evt: TaxCaseEvent | null,
  preselectEventType?: CaseEventType,
): string {
  if (evt) {
    const matched = options.find((o) => {
      if (o.eventType !== evt.type) return false;
      if (evt.type === 'art238_result') {
        return o.art238Outcome === evt.art238Outcome;
      }
      if (evt.type === 'board_verdict') {
        return o.verdictOutcome === evt.verdictOutcome;
      }
      if (evt.type === 'art251_verdict') {
        return o.verdictOutcome === evt.verdictOutcome;
      }
      if (evt.type === 'board_primary_post_verdict') {
        return o.primaryPostVerdictChoice === evt.primaryPostVerdictChoice;
      }
      if (evt.type === 'supreme_verdict') {
        return o.supremeOutcome === evt.supremeOutcome;
      }
      if (evt.type === 'divan_verdict') {
        return o.divanOutcome === evt.divanOutcome;
      }
      if (evt.type === 'divan_direct_decision') {
        return o.directVerdictAccepted === evt.directVerdictAccepted;
      }
      if (evt.type === 'board_invite') {
        return o.reinviteReasonKind === evt.reinviteReasonKind;
      }
      if (evt.type === 'executive_verdict_216') {
        return o.executiveObjectionOutcome === evt.executiveObjectionOutcome;
      }
      return true;
    });
    if (matched) return matched.id;
  }
  if (preselectEventType) {
    const matched = options.find((o) => o.eventType === preselectEventType);
    if (matched) return matched.id;
  }
  return options[0]?.id ?? '';
}

export const EventsCaseWorkflowModal: React.FC<
  EventsCaseWorkflowModalProps
> = ({
  businessName,
  taxCase,
  entityType,
  initialSelectedEventType,
  initialStepCursor,
  insertBeforeEventId,
  onClose,
  onAppendEvent,
  onInsertEventsBefore,
  onUpdateEvent,
  onVoidLastEvent,
  onDeleteCaseEventWithHierarchy,
  onRequestDeleteCase,
  onPreviewAttachment,
  onOpenSpecialistReferral,
}) => {
  const [isObjectionEditorOpen, setIsObjectionEditorOpen] = useState(false);
  const [objectionEditorDraft, setObjectionEditorDraft] = useState('');
  const [objectionEditorHadSavedText, setObjectionEditorHadSavedText] =
    useState(false);
  const dialogRef = useModalAccessibility<HTMLDivElement>(true, () => {
    if (isObjectionEditorOpen) {
      setIsObjectionEditorOpen(false);
      return;
    }
    onClose();
  });
  const today = getTodayJalali();
  const todayStr = getTodayJalaliString();
  const defaultFutureHearing = addDaysToJalali(today.jy, today.jm, today.jd, 15);

  const tipActiveEvents = useMemo(
    () => (taxCase.events ?? []).filter((e) => !e.voided),
    [taxCase.events],
  );
  const tipDerived = useMemo(
    () => deriveTaxCaseState(taxCase, todayStr, entityType),
    [taxCase, todayStr, entityType],
  );

  // When set, we are inserting missed intermediate event(s) right before active event with this ID.
  const [activeInsertBeforeId, setActiveInsertBeforeId] = useState<
    string | undefined
  >(() => insertBeforeEventId);
  const insertBeforeIdx = useMemo(
    () =>
      activeInsertBeforeId
        ? tipActiveEvents.findIndex((e) => e.id === activeInsertBeforeId)
        : -1,
    [activeInsertBeforeId, tipActiveEvents],
  );
  const isInsertBeforeMode = insertBeforeIdx !== -1;
  const targetAfterEvent = isInsertBeforeMode
    ? tipActiveEvents[insertBeforeIdx]
    : null;

  // Cursor across recorded active events [0 .. tipActiveEvents.length].
  // stepCursor === tipActiveEvents.length means creating a new event at the tip.
  const [stepCursor, setStepCursor] = useState<number>(() => {
    if (insertBeforeEventId) {
      const idx = tipActiveEvents.findIndex((e) => e.id === insertBeforeEventId);
      if (idx !== -1) return idx;
    }
    if (initialStepCursor !== undefined) {
      return Math.max(0, Math.min(initialStepCursor, tipActiveEvents.length));
    }
    return tipActiveEvents.length;
  });
  const clampedCursor = Math.min(stepCursor, tipActiveEvents.length);
  const isEditingPastEvent =
    !isInsertBeforeMode && clampedCursor < tipActiveEvents.length;
  const editingEvent = isEditingPastEvent
    ? tipActiveEvents[clampedCursor]
    : null;

  const contextTaxCase = useMemo<TaxCase>(() => {
    if (!isEditingPastEvent && !isInsertBeforeMode) return taxCase;
    const prefixActiveIds = new Set(
      tipActiveEvents.slice(0, clampedCursor).map((e) => e.id),
    );
    return {
      ...taxCase,
      events: (taxCase.events ?? []).filter(
        (e) => e.voided || prefixActiveIds.has(e.id),
      ),
    };
  }, [taxCase, tipActiveEvents, clampedCursor, isEditingPastEvent, isInsertBeforeMode]);

  const derived = useMemo(
    () => deriveTaxCaseState(contextTaxCase, todayStr, entityType),
    [contextTaxCase, todayStr, entityType],
  );
  const formConfig = useMemo(
    () => getTaxTypeFormConfig(taxCase.taxType),
    [taxCase.taxType],
  );

  const stageSpec = useMemo<StageQuestionSpec>(() => {
    const baseSpec = buildStageSpec(derived, taxCase.notificationType);
    if (
      !isInsertBeforeMode &&
      derived.stageId === 'final_sheet_issued' &&
      !derived.hasFinalSheetAfterArt251Adjust
    ) {
      const targetExecType = editingEvent
        ? editingEvent.type
        : initialSelectedEventType;
      const shortcutOpt = targetExecType
        ? FINAL_SHEET_EXECUTIVE_SHORTCUT_OPTIONS[targetExecType]
        : undefined;
      if (shortcutOpt) {
        return {
          question: shortcutOpt.title,
          options: [shortcutOpt],
        };
      }
    }
    if (!isInsertBeforeMode || !targetAfterEvent) return baseSpec;
    if (targetAfterEvent.type === 'board_verdict') {
      return {
        ...baseSpec,
        question: `درج مرحلهٔ جاافتاده پیش از «${EVENT_ACTION_CATALOG[targetAfterEvent.type]?.title ?? 'رأی هیأت'}»`,
        options: baseSpec.options.filter(
          (o) => o.eventType === 'board_expert_order',
        ),
      };
    }
    if (targetAfterEvent.type === 'art238_result') {
      return {
        ...baseSpec,
        question: `درج مرحلهٔ جاافتاده پیش از «${EVENT_ACTION_CATALOG[targetAfterEvent.type]?.title ?? 'نتیجهٔ ماده ۲۳۸'}»`,
        options: baseSpec.options.filter(
          (o) => o.eventType === 'art238_expert_order',
        ),
      };
    }
    const nonDuplicateOpts = baseSpec.options.filter(
      (o) => o.eventType !== targetAfterEvent.type,
    );
    return {
      ...baseSpec,
      question: `درج مرحلهٔ پیش از «${EVENT_ACTION_CATALOG[targetAfterEvent.type]?.title ?? targetAfterEvent.type}»`,
      options: nonDuplicateOpts.length > 0 ? nonDuplicateOpts : baseSpec.options,
    };
  }, [
    derived,
    taxCase.notificationType,
    isInsertBeforeMode,
    targetAfterEvent,
    editingEvent,
    initialSelectedEventType,
  ]);

  const [art251VerdictOutcomeChoice, setArt251VerdictOutcomeChoice] = useState<
    'confirm_as_is' | 'adjust'
  >('confirm_as_is');

  const isGuidedArt251VerdictStage =
    !isInsertBeforeMode &&
    !editingEvent &&
    POST_FINAL_SHEET_CONFIG.allowArt251Bis &&
    derived.art251TrackStatus === 'pending' &&
    !derived.hasSupremeCouncilVisited &&
    !derived.hasDivanFinalComplaintRejected &&
    (derived.stageId === 'final_sheet_issued' ||
      derived.stageId === 'art251_pending') &&
    derived.allowedActions.some((a) => a.eventType === 'supreme_complaint') &&
    derived.allowedActions.some((a) => a.eventType === 'art251_verdict');

  const isDualTrackStage =
    !isInsertBeforeMode &&
    !editingEvent &&
    !isGuidedArt251VerdictStage &&
    POST_FINAL_SHEET_CONFIG.allowArt251Bis &&
    (derived.stageId === 'final_sheet_issued' ||
      derived.stageId === 'board_parallel_divan_confirmed' ||
      derived.stageId === 'supreme_council_pending' ||
      derived.stageId === 'board_parallel_waiting_invite' ||
      derived.stageId === 'board_parallel_invited' ||
      derived.stageId === 'divan_pending' ||
      derived.stageId === 'divan_recomplaint_pending' ||
      derived.stageId === 'divan_official_expert_pending');

  const guidedArt251PrimaryOptions = useMemo<StageQuestionOption[]>(() => {
    if (!isGuidedArt251VerdictStage) return [];
    return [
      {
        id: 'art251_verdict_confirm',
        title: 'تأیید عین برگ قطعی',
        subtitle:
          'تأیید بدون تغییر ارقام — مرحله بعدی: اعتراض به شورای عالی مالیاتی',
        eventType: 'art251_verdict',
        verdictOutcome: 'confirm_as_is',
        previewText:
          'با ذخیره، رأی تأیید عین ثبت شده و گزینهٔ «اعتراض به شورای عالی مالیاتی» به‌صورت خودکار به‌عنوان اقدام بعدی نمایش داده می‌شود.',
      },
      {
        id: 'art251_verdict_adjust',
        title: 'تعدیل مالیات (انتقال به برگ قطعی اصلاحی)',
        subtitle:
          'انتقال پرونده به مرحلهٔ صدور برگ قطعی اصلاحی برای ثبت ارقام جدید',
        eventType: 'art251_verdict',
        verdictOutcome: 'adjust',
        previewText:
          'با ذخیره، پرونده به مرحلهٔ «منتظر صدور برگ قطعی اصلاحی» می‌رود تا ارقام جدید ثبت شوند.',
      },
    ];
  }, [isGuidedArt251VerdictStage]);

  const guidedArt251SecondaryOptions = useMemo<StageQuestionOption[]>(() => {
    if (!isGuidedArt251VerdictStage) return [];
    const allowedSet = new Set(derived.allowedActions.map((a) => a.eventType));
    const opts: StageQuestionOption[] = [];
    if (allowedSet.has('supreme_complaint')) {
      opts.push({
        id: 'supreme_complaint_parallel',
        title:
          'هنوز رأی نیامده؛ می‌خواهم اعتراض به شورای عالی مالیاتی را ثبت کنم',
        subtitle:
          'ثبت زودهنگام اعتراض به شورا پیش از انقضای مهلت ۱ ماهه؛ ۲۵۱ مکرر نیز فعال می‌ماند',
        badgeText: 'پیش از اتمام مهلت',
        eventType: 'supreme_complaint',
        previewText:
          'با ثبت، پرونده وارد مرحلهٔ «شورای عالی مالیاتی» می‌شود و مسیر ماده ۲۵۱ مکرر نیز فعال باقی می‌ماند.',
      });
    }
    const extraOpts = stageSpec.options.filter(
      (o) =>
        o.eventType !== 'art251_verdict' &&
        o.eventType !== 'art251_objection' &&
        o.eventType !== 'supreme_complaint',
    );
    return [...opts, ...extraOpts];
  }, [isGuidedArt251VerdictStage, derived.allowedActions, stageSpec.options]);

  const mainTrackOptions = useMemo(
    () =>
      stageSpec.options.filter(
        (o) =>
          o.eventType !== 'art251_objection' && o.eventType !== 'art251_verdict',
      ),
    [stageSpec.options],
  );

  const art251TrackOptions = useMemo<StageQuestionOption[]>(() => {
    const allowedSet = new Set(derived.allowedActions.map((a) => a.eventType));
    if (
      derived.art251TrackStatus === 'not_filed' &&
      allowedSet.has('art251_objection')
    ) {
      return [
        {
          id: 'art251_objection_dual',
          title: 'اعتراض به هیأت ماده ۲۵۱ مکرر ثبت کرده‌ام',
          subtitle:
            'به‌صورت مستقل ثبت می‌شود و مسیر اصلی (شورای عالی / دیوان) همچنان باز می‌ماند',
          badgeText: 'هم‌زمان',
          eventType: 'art251_objection',
          previewText:
            'اعتراض ماده ۲۵۱ مکرر ثبت می‌شود و وضعیت یا مهلت مسیر اصلی تغییر نمی‌کند.',
        },
      ];
    }
    if (
      derived.art251TrackStatus === 'pending' &&
      allowedSet.has('art251_verdict')
    ) {
      return [
        {
          id: 'art251_verdict_dual',
          title: 'رأی هیأت ماده ۲۵۱ مکرر صادر شد',
          subtitle: 'نتیجهٔ رأی (تأیید عین یا تعدیل) را در زیر انتخاب کنید',
          badgeText: 'در حال رسیدگی',
          eventType: 'art251_verdict',
          verdictOutcome: art251VerdictOutcomeChoice,
          previewText:
            art251VerdictOutcomeChoice === 'adjust'
              ? 'با ثبت، پرونده به مرحلهٔ «منتظر صدور برگ قطعی اصلاحی» می‌رود و ارقام جدید در آن مرحله ثبت می‌شوند.'
              : 'با ثبت، فقط مسیر ماده ۲۵۱ مکرر با رأی تأیید عین بسته می‌شود و مسیر اصلی پرونده همچنان باز و فعال می‌ماند.',
        },
      ];
    }
    return [];
  }, [
    derived.art251TrackStatus,
    derived.allowedActions,
    art251VerdictOutcomeChoice,
  ]);

  const visibleOptions = useMemo(
    () =>
      isGuidedArt251VerdictStage
        ? [...guidedArt251PrimaryOptions, ...guidedArt251SecondaryOptions]
        : isDualTrackStage
          ? [...mainTrackOptions, ...art251TrackOptions]
          : stageSpec.options,
    [
      isGuidedArt251VerdictStage,
      guidedArt251PrimaryOptions,
      guidedArt251SecondaryOptions,
      isDualTrackStage,
      mainTrackOptions,
      art251TrackOptions,
      stageSpec.options,
    ],
  );

  const [selectedOptionId, setSelectedOptionId] = useState<string>(() =>
    findMatchingOptionId(
      isGuidedArt251VerdictStage
        ? [...guidedArt251PrimaryOptions, ...guidedArt251SecondaryOptions]
        : isDualTrackStage
          ? [...mainTrackOptions, ...art251TrackOptions]
          : stageSpec.options,
      editingEvent,
      initialSelectedEventType,
    ),
  );

  const defaultInsertEventDate = targetAfterEvent?.eventDate ?? todayStr;
  const priorInviteEvent = useMemo(() => {
    if (!isInsertBeforeMode) return null;
    for (let i = Math.min(clampedCursor - 1, tipActiveEvents.length - 1); i >= 0; i--) {
      if (tipActiveEvents[i].type === 'board_invite') {
        return tipActiveEvents[i];
      }
    }
    return null;
  }, [isInsertBeforeMode, clampedCursor, tipActiveEvents]);

  // Common event fields
  const [eventDate, setEventDate] = useState(
    () => editingEvent?.eventDate ?? defaultInsertEventDate,
  );
  const [notificationDate, setNotificationDate] = useState(
    () =>
      editingEvent?.notificationDate ??
      editingEvent?.eventDate ??
      defaultInsertEventDate,
  );
  const [issueDate, setIssueDate] = useState(
    () =>
      editingEvent?.issueDate ??
      editingEvent?.eventDate ??
      defaultInsertEventDate,
  );
  const [documentNumber, setDocumentNumber] = useState(
    () => editingEvent?.documentNumber ?? '',
  );
  const [finalSheetPenaltiesRials, setFinalSheetPenaltiesRials] = useState(
    () =>
      editingEvent?.finalSheetPenaltiesRials !== undefined
        ? String(editingEvent.finalSheetPenaltiesRials)
        : '',
  );
  const [fsArt190, setFsArt190] = useState(() =>
    editingEvent?.finalSheetPenaltyBreakdown?.article190Rials !== undefined
      ? String(editingEvent.finalSheetPenaltyBreakdown.article190Rials)
      : '',
  );
  const [fsArt192, setFsArt192] = useState(() =>
    editingEvent?.finalSheetPenaltyBreakdown?.article192Rials !== undefined
      ? String(editingEvent.finalSheetPenaltyBreakdown.article192Rials)
      : '',
  );
  const [fsArt193Bal, setFsArt193Bal] = useState(() =>
    editingEvent?.finalSheetPenaltyBreakdown?.article193BalanceSheetRials !== undefined
      ? String(editingEvent.finalSheetPenaltyBreakdown.article193BalanceSheetRials)
      : '',
  );
  const [fsArt193Books, setFsArt193Books] = useState(() =>
    editingEvent?.finalSheetPenaltyBreakdown?.article193BooksRials !== undefined
      ? String(editingEvent.finalSheetPenaltyBreakdown.article193BooksRials)
      : '',
  );
  const [fsArt272, setFsArt272] = useState(() =>
    editingEvent?.finalSheetPenaltyBreakdown?.article272AuditRials !== undefined
      ? String(editingEvent.finalSheetPenaltyBreakdown.article272AuditRials)
      : '',
  );
  // برگ قطعی مالیات تکلیفی: جدول «محاسبه مالیات تکلیفی»
  const [withholdingFinalInputs, setWithholdingFinalInputs] =
    useState<WithholdingFinalInputs>(() =>
      buildWithholdingFinalInputs(
        editingEvent?.finalSheetWithholdingBreakdown,
        editingEvent?.figures ?? derived.effectiveFigures,
      ),
    );
  // برگ قطعی / اصلاحی مالیات بر عملکرد (چیدمان ۱۲ستونه مطابق فایل ارسالی)
  const [performanceFinalInputs, setPerformanceFinalInputs] =
    useState<PerformanceFinalFormState>(() =>
      buildPerformanceFinalFormState(
        editingEvent?.finalSheetPerformanceBreakdown,
        editingEvent?.figures ?? derived.effectiveFigures,
        taxCase,
      ),
    );
  // برگ قطعی ماده ۱۶۹ مکرر: جدول جرائم هفت‌گانه + هزینه دادرسی، بخشودگی و پرداختی‌ها
  const [article169FinalInputs, setArticle169FinalInputs] =
    useState<Article169FinalInputs>(() =>
      buildArticle169FinalInputs(
        editingEvent?.finalSheetArticle169Breakdown,
        taxCase,
      ),
    );
  // برگ قطعی مالیات حقوق: جدول «محاسبه مالیات حقوق»
  const [salaryFinalInputs, setSalaryFinalInputs] = useState<SalaryFinalInputs>(
    () =>
      buildSalaryFinalInputs(
        editingEvent?.finalSheetSalaryBreakdown,
        editingEvent?.figures ?? derived.effectiveFigures,
        taxCase,
      ),
  );
  // برگ تشخیص جدید صادرشده پس از تعدیل ارقام (جزئی از مراحل اعتراض همین پرونده)
  const [newAssessmentNumber, setNewAssessmentNumber] = useState(
    () => editingEvent?.newAssessmentNumber ?? '',
  );
  const [newAssessmentIssueDate, setNewAssessmentIssueDate] = useState(
    () =>
      editingEvent?.newAssessmentIssueDate ??
      editingEvent?.eventDate ??
      defaultInsertEventDate,
  );
  const [newAssessmentNotificationDate, setNewAssessmentNotificationDate] =
    useState(
      () =>
        editingEvent?.newAssessmentNotificationDate ??
        editingEvent?.notificationDate ??
        editingEvent?.eventDate ??
        defaultInsertEventDate,
    );
  const [description, setDescription] = useState(
    () => editingEvent?.description ?? '',
  );
  const [objectionText, setObjectionText] = useState(
    () => editingEvent?.objectionText ?? '',
  );
  const [outOfDeadlineNote, setOutOfDeadlineNote] = useState(
    () => editingEvent?.outOfDeadlineNote ?? '',
  );
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [existingAttachment, setExistingAttachment] =
    useState<AttachmentMeta | null>(() => editingEvent?.attachment ?? null);

  // Action-specific fields
  const [expertName, setExpertName] = useState(
    () => editingEvent?.expertName ?? '',
  );
  const [expertExecutionDate, setExpertExecutionDate] = useState(
    () => editingEvent?.expertExecutionDate ?? '',
  );
  const [expertResult, setExpertResult] = useState(
    () => editingEvent?.expertResult ?? '',
  );
  const [hearingDate, setHearingDate] = useState(
    () => editingEvent?.hearingDate ?? defaultFutureHearing,
  );
  const [hearingTime, setHearingTime] = useState(
    () => editingEvent?.hearingTime ?? '10:00',
  );
  const [hearingLocation, setHearingLocation] = useState(
    () => editingEvent?.hearingLocation ?? '',
  );
  const [taxAdministrationApproved, setTaxAdministrationApproved] = useState(
    () => Boolean(editingEvent?.taxAdministrationApproved),
  );

  // Paired follow-up board_invite fields when inserting board_expert_order before board_verdict
  const [reinviteNotificationDate, setReinviteNotificationDate] = useState(
    () => targetAfterEvent?.eventDate ?? todayStr,
  );
  const [reinviteHearingDate, setReinviteHearingDate] = useState(
    () => targetAfterEvent?.eventDate ?? todayStr,
  );
  const [reinviteHearingTime, setReinviteHearingTime] = useState(
    () => priorInviteEvent?.hearingTime ?? '10:00',
  );
  const [reinviteHearingLocation, setReinviteHearingLocation] = useState(
    () => priorInviteEvent?.hearingLocation ?? '',
  );
  const [reinviteDocumentNumber, setReinviteDocumentNumber] = useState('');

  const [objector, setObjector] = useState<CaseObjectorParty>(
    () => editingEvent?.objector ?? 'مودی',
  );
  const [residency, setResidency] = useState<DivanResidencyType>(
    () => editingEvent?.residency ?? 'inside',
  );
  const [closingReason, setClosingReason] = useState<CaseClosingReason>(
    () => editingEvent?.closingReason ?? 'قطعی شد',
  );
  const [closingReasonNote, setClosingReasonNote] = useState(
    () => editingEvent?.closingReasonNote ?? '',
  );
  // Executive / Article 216 state
  const [executionAmountInput, setExecutionAmountInput] = useState(() =>
    editingEvent?.executionAmountRials !== undefined
      ? String(editingEvent.executionAmountRials)
      : '',
  );
  const [installmentAmountInput, setInstallmentAmountInput] = useState(() =>
    editingEvent?.installmentAmountRials !== undefined
      ? String(editingEvent.installmentAmountRials)
      : '',
  );
  const [installmentCountInput, setInstallmentCountInput] = useState(() =>
    editingEvent?.installmentCount !== undefined
      ? String(editingEvent.installmentCount)
      : '',
  );
  const [installmentStartDate, setInstallmentStartDate] = useState(
    () => editingEvent?.installmentStartDate ?? todayStr,
  );
  const [forgivenPenaltyInput, setForgivenPenaltyInput] = useState(() =>
    editingEvent?.forgivenPenaltyRials !== undefined
      ? String(editingEvent.forgivenPenaltyRials)
      : '',
  );
  const [executiveAdjustedAmountInput, setExecutiveAdjustedAmountInput] =
    useState(() =>
      editingEvent?.type === 'executive_verdict_216' &&
      editingEvent?.finalAmountRials !== undefined
        ? String(editingEvent.finalAmountRials)
        : '',
    );

  // Progressive disclosure toggle for full formula deductions
  const [showAllFinancialFields, setShowAllFinancialFields] = useState(false);

  // Overflow menu, history, rollback drawers & save feedback
  const [menuOpen, setMenuOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [voidPanelOpen, setVoidPanelOpen] = useState(false);
  const [voidReason, setVoidReason] = useState('');
  const [voidError, setVoidError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [saveSuccessMsg, setSaveSuccessMsg] = useState('');
  const [pendingBranchVoidCount, setPendingBranchVoidCount] = useState(0);
  const [confirmDeleteStep, setConfirmDeleteStep] = useState(false);
  const [showErrors, setShowErrors] = useState(false);

  const editingDeleteImpact = useMemo(
    () =>
      isEditingPastEvent && editingEvent
        ? inspectEventDeletionImpact(taxCase, editingEvent.id, todayStr)
        : null,
    [isEditingPastEvent, editingEvent, taxCase, todayStr],
  );

  // Versioned figures draft
  const [figuresInputs, setFiguresInputs] = useState<FiguresInputMap>(() =>
    snapshotToInputs(editingEvent?.figures ?? derived.effectiveFigures),
  );

  const hydrateForStep = (
    targetEvt: TaxCaseEvent | null,
    targetDerived: DerivedTaxCaseState,
    preselect?: CaseEventType,
  ) => {
    const baseSpec = buildStageSpec(targetDerived, taxCase.notificationType);
    const shortcutType = targetEvt ? targetEvt.type : preselect;
    const shortcutOpt =
      targetDerived.stageId === 'final_sheet_issued' &&
      !targetDerived.hasFinalSheetAfterArt251Adjust &&
      shortcutType
        ? FINAL_SHEET_EXECUTIVE_SHORTCUT_OPTIONS[shortcutType]
        : undefined;
    const spec = shortcutOpt
      ? {question: shortcutOpt.title, options: [shortcutOpt]}
      : baseSpec;
    setSelectedOptionId(findMatchingOptionId(spec.options, targetEvt, preselect));
    setArt251VerdictOutcomeChoice('confirm_as_is');
    setEventDate(targetEvt?.eventDate ?? todayStr);
    setNotificationDate(
      targetEvt?.notificationDate ?? targetEvt?.eventDate ?? todayStr,
    );
    setIssueDate(targetEvt?.issueDate ?? targetEvt?.eventDate ?? todayStr);
    setDocumentNumber(targetEvt?.documentNumber ?? '');
    setNewAssessmentNumber(targetEvt?.newAssessmentNumber ?? '');
    setNewAssessmentIssueDate(
      targetEvt?.newAssessmentIssueDate ?? targetEvt?.eventDate ?? todayStr,
    );
    setNewAssessmentNotificationDate(
      targetEvt?.newAssessmentNotificationDate ??
        targetEvt?.notificationDate ??
        targetEvt?.eventDate ??
        todayStr,
    );
    setDescription(targetEvt?.description ?? '');
    setObjectionText(targetEvt?.objectionText ?? '');
    setOutOfDeadlineNote(targetEvt?.outOfDeadlineNote ?? '');
    setSelectedFile(null);
    setExistingAttachment(targetEvt?.attachment ?? null);
    setExpertName(targetEvt?.expertName ?? '');
    setExpertExecutionDate(targetEvt?.expertExecutionDate ?? '');
    setExpertResult(targetEvt?.expertResult ?? '');
    setHearingDate(targetEvt?.hearingDate ?? defaultFutureHearing);
    setHearingTime(targetEvt?.hearingTime ?? '10:00');
    setHearingLocation(targetEvt?.hearingLocation ?? '');
    setTaxAdministrationApproved(
      Boolean(targetEvt?.taxAdministrationApproved),
    );
    setObjector(targetEvt?.objector ?? 'مودی');
    setResidency(targetEvt?.residency ?? 'inside');
    setClosingReason(targetEvt?.closingReason ?? 'قطعی شد');
    setClosingReasonNote(targetEvt?.closingReasonNote ?? '');
    setExecutionAmountInput(
      targetEvt?.executionAmountRials !== undefined
        ? String(targetEvt.executionAmountRials)
        : '',
    );
    setInstallmentAmountInput(
      targetEvt?.installmentAmountRials !== undefined
        ? String(targetEvt.installmentAmountRials)
        : '',
    );
    setInstallmentCountInput(
      targetEvt?.installmentCount !== undefined
        ? String(targetEvt.installmentCount)
        : '',
    );
    setInstallmentStartDate(targetEvt?.installmentStartDate ?? todayStr);
    setForgivenPenaltyInput(
      targetEvt?.forgivenPenaltyRials !== undefined
        ? String(targetEvt.forgivenPenaltyRials)
        : '',
    );
    setExecutiveAdjustedAmountInput(
      targetEvt?.type === 'executive_verdict_216' &&
        targetEvt?.finalAmountRials !== undefined
        ? String(targetEvt.finalAmountRials)
        : '',
    );
    setFiguresInputs(
      snapshotToInputs(targetEvt?.figures ?? targetDerived.effectiveFigures),
    );
    setWithholdingFinalInputs(
      buildWithholdingFinalInputs(
        targetEvt?.finalSheetWithholdingBreakdown,
        targetEvt?.figures ?? targetDerived.effectiveFigures,
      ),
    );
    setSalaryFinalInputs(
      buildSalaryFinalInputs(
        targetEvt?.finalSheetSalaryBreakdown,
        targetEvt?.figures ?? targetDerived.effectiveFigures,
        taxCase,
      ),
    );
    setArticle169FinalInputs(
      buildArticle169FinalInputs(
        targetEvt?.finalSheetArticle169Breakdown,
        taxCase,
      ),
    );
    setPerformanceFinalInputs(
      buildPerformanceFinalFormState(
        targetEvt?.finalSheetPerformanceBreakdown,
        targetEvt?.figures ?? targetDerived.effectiveFigures,
        taxCase,
      ),
    );
    setSubmitError('');
    setSaveSuccessMsg('');
    setPendingBranchVoidCount(0);
    setConfirmDeleteStep(false);
    setShowErrors(false);
  };

  const goToCursor = (nextCursor: number) => {
    setActiveInsertBeforeId(undefined);
    const clamped = Math.max(0, Math.min(nextCursor, tipActiveEvents.length));
    const isPast = clamped < tipActiveEvents.length;
    const prefixIds = new Set(
      tipActiveEvents.slice(0, clamped).map((e) => e.id),
    );
    const nextCtxCase: TaxCase = isPast
      ? {
          ...taxCase,
          events: (taxCase.events ?? []).filter(
            (e) => e.voided || prefixIds.has(e.id),
          ),
        }
      : taxCase;
    const nextDerived = deriveTaxCaseState(nextCtxCase, todayStr);
    const nextTargetEvt = isPast ? tipActiveEvents[clamped] : null;
    hydrateForStep(
      nextTargetEvt,
      nextDerived,
      !isPast ? initialSelectedEventType : undefined,
    );
    setStepCursor(clamped);
  };

  // Keep cursor & form synchronized if activeEvents shrink externally (e.g. void last action)
  const prevActiveLenRef = useRef(tipActiveEvents.length);
  useEffect(() => {
    if (tipActiveEvents.length !== prevActiveLenRef.current) {
      prevActiveLenRef.current = tipActiveEvents.length;
      if (stepCursor > tipActiveEvents.length) {
        const nextClamped = tipActiveEvents.length;
        const nextDerived = deriveTaxCaseState(taxCase, todayStr);
        hydrateForStep(null, nextDerived, initialSelectedEventType);
        setStepCursor(nextClamped);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tipActiveEvents.length]);

  const activeOption = useMemo(
    () =>
      visibleOptions.find((o) => o.id === selectedOptionId) ??
      visibleOptions[0] ??
      null,
    [visibleOptions, selectedOptionId],
  );

  const selectedType: CaseEventType | null = activeOption?.eventType ?? null;

  const handleSelectOption = (opt: StageQuestionOption) => {
    setSelectedOptionId(opt.id);
    setShowErrors(false);
    setSubmitError('');
    setSaveSuccessMsg('');
    setPendingBranchVoidCount(0);
    if (
      editingEvent &&
      editingEvent.figures &&
      findMatchingOptionId([opt], editingEvent) === opt.id
    ) {
      setFiguresInputs(snapshotToInputs(editingEvent.figures));
    } else if (!editingEvent) {
      setFiguresInputs(snapshotToInputs(derived.effectiveFigures));
    }
    if (opt.reinviteReasonKind === 'taxpayer_request') {
      setTaxAdministrationApproved(
        Boolean(editingEvent?.taxAdministrationApproved),
      );
    } else {
      setTaxAdministrationApproved(false);
    }
  };

  const art238Outcome = activeOption?.art238Outcome ?? 'agreement';
  const verdictOutcome = activeOption?.verdictOutcome ?? 'confirm_as_is';
  const reinviteReasonKind = activeOption?.reinviteReasonKind;
  const primaryPostVerdictChoice =
    activeOption?.primaryPostVerdictChoice ?? 'no_objection';
  const supremeOutcome = activeOption?.supremeOutcome ?? 'affirm';
  const divanOutcome = activeOption?.divanOutcome ?? 'reject';
  const directVerdictAccepted = activeOption?.directVerdictAccepted ?? true;
  const executiveObjectionOutcome =
    activeOption?.executiveObjectionOutcome ?? 'confirm';

  const computedFiguresSnapshot = useMemo<TaxCaseNumbersSnapshot>(() => {
    const vals = inputsToValues(figuresInputs);
    return calculateFiguresWithFormula(taxCase, vals);
  }, [figuresInputs, taxCase]);

  const isBoardVerdictAdjust =
    selectedType === 'board_verdict' && verdictOutcome === 'adjust';

  const usesFiguresEditor = useMemo(() => {
    if (!selectedType) return false;
    if (selectedType === 'amended_assessment_issued') return true;
    return selectedType === 'final_sheet_issued';
  }, [selectedType]);

  const isWithholdingFinalSheet =
    selectedType === 'final_sheet_issued' &&
    taxCase.taxType === 'مالیات تکلیفی';
  const isSalaryFinalSheet =
    selectedType === 'final_sheet_issued' &&
    taxCase.taxType === 'مالیات بر حقوق';
  const isArticle169FinalSheet =
    selectedType === 'final_sheet_issued' &&
    taxCase.taxType === 'ماده ۱۶۹ مکرر';
  const isPerformanceFinalSheet =
    selectedType === 'final_sheet_issued' &&
    taxCase.taxType === 'مالیات بر عملکرد';

  const effectiveEventFigures = useMemo<TaxCaseNumbersSnapshot | undefined>(() => {
    if (!selectedType) return undefined;
    if (selectedType === 'board_verdict' && verdictOutcome === 'confirm_as_is') {
      return derived.effectiveFigures;
    }
    if (!usesFiguresEditor) return undefined;
    if (isSalaryFinalSheet) {
      const calc = computeSalaryFinal(salaryFinalInputs);
      return calculateFiguresWithFormula(taxCase, {
        taxableIncomeRials: calc.taxBase,
        assessedTaxRials: calc.assessedTax,
        taxPenaltiesRials: calc.totalAdditions,
        paidTaxRials: calc.totalPaid,
        article105IncentiveRials: 0,
        taxExemptionRials: 0,
        goodComplianceRewardRials: 0,
      });
    }
    if (isWithholdingFinalSheet) {
      const calc = computeWithholdingFinal(withholdingFinalInputs);
      return calculateFiguresWithFormula(taxCase, {
        taxableIncomeRials: calc.payments,
        assessedTaxRials: calc.tax,
        taxPenaltiesRials: calc.totalAdditions,
        paidTaxRials: calc.totalPaid,
        article105IncentiveRials: 0,
        taxExemptionRials: 0,
        goodComplianceRewardRials: 0,
      });
    }
    if (isArticle169FinalSheet) {
      const calc = computeArticle169Final(article169FinalInputs);
      return calculateFiguresWithFormula(taxCase, {
        taxableIncomeRials: 0,
        assessedTaxRials: 0,
        taxPenaltiesRials: calc.penaltiesTotal + calc.courtCost,
        taxExemptionRials: calc.discount,
        paidTaxRials: calc.totalPaid,
        article105IncentiveRials: 0,
        goodComplianceRewardRials: 0,
      });
    }
    if (isPerformanceFinalSheet) {
      const calc = computePerformanceFinalForm(performanceFinalInputs);
      return calculateFiguresWithFormula(taxCase, {
        taxableIncomeRials: calc.netTaxable,
        assessedTaxRials: calc.taxGross,
        taxPenaltiesRials: calc.penaltiesTotal,
        article105IncentiveRials: 0,
        taxExemptionRials: calc.taxDiscount,
        paidTaxRials: calc.taxPaid,
        goodComplianceRewardRials: calc.rewardSum,
      });
    }
    return computedFiguresSnapshot;
  }, [
    selectedType,
    verdictOutcome,
    usesFiguresEditor,
    isWithholdingFinalSheet,
    isSalaryFinalSheet,
    isArticle169FinalSheet,
    performanceFinalInputs,
    isPerformanceFinalSheet,
    withholdingFinalInputs,
    salaryFinalInputs,
    article169FinalInputs,
    taxCase,
    derived.effectiveFigures,
    computedFiguresSnapshot,
  ]);

  const autoLatePenalty = useMemo(() => {
    if (taxCase.taxType !== 'مالیات بر عملکرد') return null;
    const hasArt238Objection = derived.activeEvents.some(
      (e) => e.type === 'objection_238',
    );
    if (!hasArt238Objection && selectedType !== 'art238_result') return null;
    const figs = usesFiguresEditor
      ? computedFiguresSnapshot
      : derived.effectiveFigures;
    return computeAutoArticle190Penalty({
      taxCase,
      figures: figs,
      entityType,
      asOfDate: eventDate || todayStr,
    });
  }, [
    taxCase,
    derived.activeEvents,
    derived.effectiveFigures,
    selectedType,
    usesFiguresEditor,
    computedFiguresSnapshot,
    entityType,
    eventDate,
    todayStr,
  ]);

  const autoLatePenaltyToday = useMemo(() => {
    if (!autoLatePenalty) return null;
    const asOf = autoLatePenalty.asOfDate;
    if (!asOf || asOf === todayStr) return null;
    const figs = usesFiguresEditor
      ? computedFiguresSnapshot
      : derived.effectiveFigures;
    return computeAutoArticle190Penalty({
      taxCase,
      figures: figs,
      entityType,
      asOfDate: todayStr,
    });
  }, [
    autoLatePenalty,
    taxCase,
    usesFiguresEditor,
    computedFiguresSnapshot,
    derived.effectiveFigures,
    entityType,
    todayStr,
  ]);

  const handleFigureChange = (key: FinancialFieldKey, val: string) => {
    setFiguresInputs((prev) => {
      const next = {...prev, [key]: val};
      if (
        key === 'assessedTaxRials' &&
        (selectedType === 'art238_result' ||
          selectedType === 'board_verdict' ||
          selectedType === 'final_sheet_issued' ||
          selectedType === 'divan_final_verdict' ||
          selectedType === 'art251_verdict')
      ) {
        const newTax = parseGroupedNumber(val) ?? 0;
        const breakdown = recomputeOtherPenalties({
          taxCase,
          assessedTaxRials: newTax,
          entityType,
        });
        if (breakdown) {
          next.taxPenaltiesRials = String(sumPenaltyBreakdown(breakdown));
        }
      }
      return next;
    });
  };

  const handleWithholdingFinalChange = (
    key: WithholdingFinalFieldKey,
    val: string,
  ) => {
    setWithholdingFinalInputs((prev) => ({...prev, [key]: val}));
  };

  const finalInputClass =
    'w-full rounded-lg border border-[var(--p-border)] bg-[var(--p-surface-low)] px-2.5 py-1.5 text-xs font-mono-num text-left text-[var(--p-text)] min-h-[34px] focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]/40 focus:border-[var(--p-primary)]';

  const renderFinalInputField = (
    key: string,
    label: string,
    value: string,
    onChange: (val: string) => void,
    ariaLabel?: string,
  ) => (
    <div key={key} className="min-w-0">
      <label className="block text-[10px] font-bold text-[var(--p-text-muted)] mb-1 leading-tight">
        {label}
      </label>
      <FormattedNumberInput
        compact
        unitLabel=""
        value={value}
        onChange={onChange}
        ariaLabel={ariaLabel ?? label}
        className={finalInputClass}
      />
    </div>
  );

  const renderFinalAutoBox = (
    key: string,
    label: string,
    value: string,
    opts?: {highlight?: boolean; words?: boolean; className?: string},
  ) => (
    <div
      key={key}
      className={`min-w-0 rounded-lg border px-2.5 py-1.5 ${
        opts?.highlight
          ? 'border-[var(--p-primary)]/40 bg-[var(--p-surface-card)]'
          : 'border-[var(--p-border)] bg-[var(--p-surface-low)]'
      } ${opts?.className ?? ''}`}
    >
      <div className="text-[10px] font-bold text-[var(--p-text-muted)] leading-tight mb-0.5">
        {label}
      </div>
      <div
        className={`font-mono-num tabular-nums break-words ${
          opts?.words
            ? 'text-[11px] font-bold text-[var(--p-primary-text)] leading-relaxed'
            : opts?.highlight
              ? 'text-sm font-extrabold text-[var(--p-primary-text)]'
              : 'text-xs font-extrabold text-[var(--p-text)]'
        }`}
      >
        {value}
      </div>
    </div>
  );

  const renderFinalNotes = () => (
    <div className="mt-3">
      <label className="block text-[11px] font-semibold text-[var(--p-text)] mb-1">
        توضیحات :
      </label>
      <textarea
        rows={2}
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        aria-label="توضیحات"
        className="w-full rounded-lg border border-[var(--p-border)] bg-[var(--p-surface-low)] px-2.5 py-1.5 text-xs text-[var(--p-text)] placeholder:text-[var(--p-text-muted)]/60 focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]/40 resize-none"
      />
    </div>
  );

  const renderWithholdingFinalSheetTable = () => {
    const calc = computeWithholdingFinal(withholdingFinalInputs);
    const field = (key: WithholdingFinalFieldKey, label: string) =>
      renderFinalInputField(
        key,
        label,
        withholdingFinalInputs[key],
        (val) => handleWithholdingFinalChange(key, val),
        label,
      );
    return (
      <div className="rounded-xl border border-[var(--p-border)] overflow-hidden">
        <div className="bg-[var(--p-surface-low)] px-3 py-2 text-center text-xs font-extrabold text-[var(--p-text)] border-b border-[var(--p-border)]">
          محاسبه مالیات تکلیفی
        </div>
        <div className="p-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-3 gap-y-2.5">
            {field('payments', 'پرداختی مشمول مالیات تکلیفی')}
            {field('tax', 'مالیات تکلیفی')}
          </div>
          <div className="mt-3 mb-2 text-[11px] font-bold text-[var(--p-text)] border-b border-[var(--p-border)]/60 pb-1">
            اضافه می‌شود :
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-3 gap-y-2.5">
            {field('p104', 'جمع جرایم موضوع ماده ۱۰۴ ق.م.م')}
            {field('p53', 'جمع جرایم موضوع ماده ۵۳ ق.م.م')}
            {field('p107', 'جمع جرایم موضوع ماده ۱۰۷ ق.م.م')}
            {field('pOther', 'جمع جرایم سایر مواد قانونی و احکام بودجه')}
            {field('p199', 'جریمه موضوع ماده ۱۹۹ - تأخیر در پرداخت')}
            {field('courtCost', 'هزینه دادرسی')}
            {field('paidPrincipal', 'پرداختی بابت اصل مالیات')}
            {field('paidPenalty', 'پرداختی بابت جریمه')}
          </div>
          <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {renderFinalAutoBox(
              'totalPaid',
              'کسـر می‌شود جمع پرداختی',
              formatRials(calc.totalPaid),
            )}
            {renderFinalAutoBox(
              'debt',
              'جمع بدهی مالیاتی',
              formatRials(calc.debt),
              {highlight: true},
            )}
          </div>
        </div>
      </div>
    );
  };

  const handleSalaryFinalChange = (
    key: SalaryFinalFieldKey,
    val: string,
  ) => {
    setSalaryFinalInputs((prev) => ({...prev, [key]: val}));
  };

  const renderSalaryFinalSheetTable = () => {
    const calc = computeSalaryFinal(salaryFinalInputs);
    const field = (key: SalaryFinalFieldKey, label: string) =>
      renderFinalInputField(
        key,
        label,
        salaryFinalInputs[key],
        (val) => handleSalaryFinalChange(key, val),
        label,
      );
    return (
      <div className="rounded-xl border border-[var(--p-border)] overflow-hidden">
        <div className="bg-[var(--p-surface-low)] px-3 py-2 text-center text-xs font-extrabold text-[var(--p-text)] border-b border-[var(--p-border)]">
          محاسبه مالیات حقوق
        </div>
        <div className="p-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-3 gap-y-2.5">
            {field('taxBase', 'مأخذ محاسبه مالیات')}
            {field('assessedTax', 'مالیات متعلق')}
          </div>
          <div className="mt-3 mb-2 text-[11px] font-bold text-[var(--p-text)] border-b border-[var(--p-border)]/60 pb-1">
            اضافه می‌شود :
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-3 gap-y-2.5">
            {field('p197', 'جریمه موضوع ماده ۱۹۷')}
            {field('p199', 'جریمه موضوع ماده ۱۹۹')}
            {field('p199Delay', 'جریمه موضوع ماده ۱۹۹ - تأخیر در پرداخت')}
            {field('courtCost', 'هزینه دادرسی')}
            {field('paidPrincipal', 'پرداختی بابت اصل مالیات')}
            {field('paidPenalty', 'پرداختی بابت جریمه')}
            {field('paidTax', 'کسـر می‌شود مالیات پرداخت شده')}
          </div>
          <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {renderFinalAutoBox(
              'debt',
              'جمع بدهی مالیاتی',
              formatRials(calc.debt),
              {highlight: true},
            )}
            {renderFinalAutoBox(
              'words',
              'جمع بدهی مالیاتی (بحروف)',
              formatRialsInWords(calc.debt),
              {words: true},
            )}
          </div>
          {renderFinalNotes()}
        </div>
      </div>
    );
  };

  const handleArticle169FinalChange = (
    key: Article169FinalFieldKey,
    val: string,
  ) => {
    setArticle169FinalInputs((prev) => ({...prev, [key]: val}));
  };

  const renderArticle169FinalSheetTable = () => {
    const calc = computeArticle169Final(article169FinalInputs);
    const field = (key: Article169FinalFieldKey, label: string, aria: string) =>
      renderFinalInputField(
        key,
        label,
        article169FinalInputs[key],
        (val) => handleArticle169FinalChange(key, val),
        aria,
      );
    return (
      <div className="rounded-xl border border-[var(--p-border)] overflow-hidden">
        <div className="bg-[var(--p-surface-low)] px-3 py-2 text-center text-xs font-extrabold text-[var(--p-text)] border-b border-[var(--p-border)]">
          جرائم عدم رعایت ضوابط ماده ۱۶۹ مکرر
        </div>
        <div className="p-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-3 gap-y-2.5">
            {ARTICLE169_FINAL_ROWS.map((row, idx) =>
              field(
                row.key,
                `${toPersianDigits(idx + 1)}. ${row.label}`,
                `مبلغ جریمه - ${row.label}`,
              ),
            )}
          </div>
          {renderFinalAutoBox(
            'penaltiesTotal',
            'جمع کل جرائم (بعدد)',
            formatRials(calc.penaltiesTotal),
            {className: 'mt-3'},
          )}
          <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-3 gap-y-2.5">
            {field('courtCost', 'اضافه می‌شود هزینه دادرسی', 'اضافه می‌شود هزینه دادرسی')}
            {field('discount', 'کسـر می‌شود بخشودگی جرائم', 'کسـر می‌شود بخشودگی جرائم')}
            {field('paidPrincipal', 'پرداختی بابت اصل مالیات', 'پرداختی بابت اصل مالیات')}
            {field('paidPenalty', 'پرداختی بابت جریمه', 'پرداختی بابت جریمه')}
          </div>
          <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {renderFinalAutoBox(
              'totalPaid',
              'کسـر می‌شود جمع پرداختی',
              formatRials(calc.totalPaid),
            )}
            {renderFinalAutoBox(
              'debt',
              'جمع بدهی مالیاتی (بعدد)',
              formatRials(calc.debt),
              {highlight: true},
            )}
            {renderFinalAutoBox(
              'words',
              'جمع (بحروف)',
              formatRialsInWords(calc.debt),
              {words: true, className: 'sm:col-span-2 lg:col-span-3'},
            )}
          </div>
          {renderFinalNotes()}
        </div>
      </div>
    );
  };


  // توافق ماده ۲۳۸ پیش از صدور برگ قطعی، برگ تشخیص جدید را در همان مراحل اعتراض ثبت می‌کند
  const producesNewAssessment =
    selectedType === 'art238_result' &&
    (art238Outcome === 'agreement' || art238Outcome === 'agreement_referral');

  const newAssessmentDueDate = useMemo(() => {
    if (!producesNewAssessment) return '';
    return (
      addDeadlineDays(
        newAssessmentNotificationDate,
        DEADLINE_CONFIG.assessmentObjectionDays,
      ) ?? ''
    );
  }, [producesNewAssessment, newAssessmentNotificationDate]);

  const validationInput = useMemo<CaseEventValidationInput | null>(() => {
    if (!selectedType) return null;
    const newAssessmentFields: Partial<CaseEventValidationInput> =
      producesNewAssessment
        ? {
            newAssessmentNumber:
              toEnglishDigits(newAssessmentNumber).trim() || undefined,
            newAssessmentIssueDate: newAssessmentIssueDate || undefined,
            newAssessmentNotificationDate:
              newAssessmentNotificationDate || undefined,
            newAssessmentDueDate: newAssessmentDueDate || undefined,
          }
        : {};
    const effectiveEvtDate =
      selectedType === 'board_invite'
        ? notificationDate || eventDate
        : selectedType === 'final_sheet_issued' ||
            selectedType === 'amended_assessment_issued'
          ? notificationDate || issueDate || eventDate
          : eventDate;

    const baseInput: CaseEventValidationInput = {
      type: selectedType,
      eventDate: effectiveEvtDate,
      description: description.trim() || undefined,
      outOfDeadlineNote: outOfDeadlineNote.trim() || undefined,
    };

    switch (selectedType) {
      case 'objection_238':
      case 'art251_objection':
        return {
          ...baseInput,
          documentNumber: toEnglishDigits(documentNumber).trim() || undefined,
        };
      case 'art238_expert_order':
        return {
          ...baseInput,
          expertName: expertName.trim(),
          expertExecutionDate: expertExecutionDate || undefined,
          expertResult: expertResult.trim() || undefined,
        };
      case 'art238_result':
        return {
          ...baseInput,
          art238Outcome,
        };
      case 'amended_assessment_issued':
        return {
          ...baseInput,
          documentNumber: toEnglishDigits(documentNumber).trim() || undefined,
          issueDate,
          notificationDate,
          figures: effectiveEventFigures,
        };
      case 'board_invite':
        return {
          ...baseInput,
          notificationDate,
          documentNumber: toEnglishDigits(documentNumber).trim() || undefined,
          hearingDate,
          hearingTime: toEnglishDigits(hearingTime).trim(),
          hearingLocation: hearingLocation.trim(),
          reinviteReasonKind,
          taxAdministrationApproved:
            reinviteReasonKind === 'taxpayer_request'
              ? taxAdministrationApproved
              : undefined,
        };
      case 'board_expert_order':
      case 'divan_official_expert':
        return {
          ...baseInput,
          documentNumber: toEnglishDigits(documentNumber).trim() || undefined,
          expertName: expertName.trim(),
          expertExecutionDate: expertExecutionDate || undefined,
          expertResult: expertResult.trim() || undefined,
        };
      case 'board_verdict':
        return {
          ...baseInput,
          notificationDate,
          documentNumber: toEnglishDigits(documentNumber).trim() || undefined,
          verdictOutcome,
          ...newAssessmentFields,
          figures: effectiveEventFigures,
        };
      case 'board_primary_post_verdict':
        return {
          ...baseInput,
          documentNumber: toEnglishDigits(documentNumber).trim() || undefined,
          primaryPostVerdictChoice,
          objector:
            primaryPostVerdictChoice === 'objection' ? objector : undefined,
        };
      case 'final_sheet_issued':
        return {
          ...baseInput,
          documentNumber: toEnglishDigits(documentNumber).trim(),
          issueDate,
          notificationDate,
          figures: effectiveEventFigures,
          finalAmountRials: effectiveEventFigures?.taxDebtRials,
          finalSheetPenaltiesRials: (() => {
            const bd = {
              article190Rials: parseGroupedNumber(fsArt190),
              article192Rials: parseGroupedNumber(fsArt192),
              article193BalanceSheetRials: parseGroupedNumber(fsArt193Bal),
              article193BooksRials: parseGroupedNumber(fsArt193Books),
              article272AuditRials: parseGroupedNumber(fsArt272),
            };
            const hasBd = Object.values(bd).some(
              (v) => v !== undefined && v !== null && v > 0,
            );
            if (hasBd) {
              return (
                (bd.article190Rials ?? 0) +
                (bd.article192Rials ?? 0) +
                (bd.article193BalanceSheetRials ?? 0) +
                (bd.article193BooksRials ?? 0) +
                (bd.article272AuditRials ?? 0)
              );
            }
            return parseGroupedNumber(finalSheetPenaltiesRials) ?? undefined;
          })(),
          finalSheetPenaltyBreakdown: (() => {
            const bd = {
              article190Rials: parseGroupedNumber(fsArt190),
              article192Rials: parseGroupedNumber(fsArt192),
              article193BalanceSheetRials: parseGroupedNumber(fsArt193Bal),
              article193BooksRials: parseGroupedNumber(fsArt193Books),
              article272AuditRials: parseGroupedNumber(fsArt272),
            };
            const hasBd = Object.values(bd).some(
              (v) => v !== undefined && v !== null && v > 0,
            );
            return hasBd ? bd : undefined;
          })(),
          finalSheetWithholdingBreakdown: isWithholdingFinalSheet
            ? {
                paymentsRials:
                  parseGroupedNumber(withholdingFinalInputs.payments) ?? 0,
                taxRials: parseGroupedNumber(withholdingFinalInputs.tax) ?? 0,
                article104PenaltyRials:
                  parseGroupedNumber(withholdingFinalInputs.p104) ?? 0,
                article53PenaltyRials:
                  parseGroupedNumber(withholdingFinalInputs.p53) ?? 0,
                article107PenaltyRials:
                  parseGroupedNumber(withholdingFinalInputs.p107) ?? 0,
                otherPenaltiesRials:
                  parseGroupedNumber(withholdingFinalInputs.pOther) ?? 0,
                article199PenaltyRials:
                  parseGroupedNumber(withholdingFinalInputs.p199) ?? 0,
                courtCostRials:
                  parseGroupedNumber(withholdingFinalInputs.courtCost) ?? 0,
                paidPrincipalRials:
                  parseGroupedNumber(withholdingFinalInputs.paidPrincipal) ?? 0,
                paidPenaltyRials:
                  parseGroupedNumber(withholdingFinalInputs.paidPenalty) ?? 0,
              }
            : undefined,
          finalSheetSalaryBreakdown: isSalaryFinalSheet
            ? {
                taxBaseRials:
                  parseGroupedNumber(salaryFinalInputs.taxBase) ?? 0,
                assessedTaxRials:
                  parseGroupedNumber(salaryFinalInputs.assessedTax) ?? 0,
                article197PenaltyRials:
                  parseGroupedNumber(salaryFinalInputs.p197) ?? 0,
                article199PenaltyRials:
                  parseGroupedNumber(salaryFinalInputs.p199) ?? 0,
                article199DelayPenaltyRials:
                  parseGroupedNumber(salaryFinalInputs.p199Delay) ?? 0,
                courtCostRials:
                  parseGroupedNumber(salaryFinalInputs.courtCost) ?? 0,
                paidPrincipalRials:
                  parseGroupedNumber(salaryFinalInputs.paidPrincipal) ?? 0,
                paidPenaltyRials:
                  parseGroupedNumber(salaryFinalInputs.paidPenalty) ?? 0,
                paidTaxRials:
                  parseGroupedNumber(salaryFinalInputs.paidTax) ?? 0,
              }
            : undefined,
          finalSheetArticle169Breakdown: isArticle169FinalSheet
            ? {
                noInvoiceIssuedRials:
                  parseGroupedNumber(
                    article169FinalInputs.noInvoiceIssued,
                  ) ?? 0,
                noEconomicCodeOnSaleInvoicesRials:
                  parseGroupedNumber(
                    article169FinalInputs.noEconomicCodeOnSaleInvoices,
                  ) ?? 0,
                noEconomicCodeOnPurchaseInvoicesRials:
                  parseGroupedNumber(
                    article169FinalInputs.noEconomicCodeOnPurchaseInvoices,
                  ) ?? 0,
                noEconomicCodeOnContractsRials:
                  parseGroupedNumber(
                    article169FinalInputs.noEconomicCodeOnContracts,
                  ) ?? 0,
                usingOthersEconomicCodeRials:
                  parseGroupedNumber(
                    article169FinalInputs.usingOthersEconomicCode,
                  ) ?? 0,
                othersUsingOwnEconomicCodeRials:
                  parseGroupedNumber(
                    article169FinalInputs.othersUsingOwnEconomicCode,
                  ) ?? 0,
                noTransactionListSubmittedRials:
                  parseGroupedNumber(
                    article169FinalInputs.noTransactionListSubmitted,
                  ) ?? 0,
                courtCostRials:
                  parseGroupedNumber(article169FinalInputs.courtCost) ?? 0,
                discountRials:
                  parseGroupedNumber(article169FinalInputs.discount) ?? 0,
                paidPrincipalRials:
                  parseGroupedNumber(article169FinalInputs.paidPrincipal) ?? 0,
                paidPenaltyRials:
                  parseGroupedNumber(article169FinalInputs.paidPenalty) ?? 0,
              }
            : undefined,
          finalSheetPerformanceBreakdown: isPerformanceFinalSheet
            ? performanceFinalFormToBreakdown(performanceFinalInputs)
            : undefined,
        };
      case 'supreme_complaint':
        return {
          ...baseInput,
          documentNumber: toEnglishDigits(documentNumber).trim(),
        };
      case 'supreme_verdict':
        return {
          ...baseInput,
          notificationDate: notificationDate || undefined,
          documentNumber: toEnglishDigits(documentNumber).trim() || undefined,
          supremeOutcome,
        };
      case 'divan_complaint':
        return {
          ...baseInput,
          documentNumber: toEnglishDigits(documentNumber).trim() || undefined,
          residency,
        };
      case 'divan_verdict':
        return {
          ...baseInput,
          notificationDate: notificationDate || undefined,
          documentNumber: toEnglishDigits(documentNumber).trim() || undefined,
          divanOutcome,
        };
      case 'divan_recomplaint':
        return {
          ...baseInput,
          documentNumber: toEnglishDigits(documentNumber).trim() || undefined,
          residency,
          directVerdictRequested: true,
        };
      case 'divan_direct_decision':
        return {
          ...baseInput,
          documentNumber: toEnglishDigits(documentNumber).trim() || undefined,
          directVerdictAccepted,
        };
      case 'divan_final_verdict':
      case 'art251_verdict':
        return {
          ...baseInput,
          notificationDate: notificationDate || undefined,
          documentNumber: toEnglishDigits(documentNumber).trim() || undefined,
          verdictOutcome,
          figures:
            selectedType === 'art251_verdict' && verdictOutcome === 'adjust'
              ? undefined
              : effectiveEventFigures,
        };
      case 'case_closed':
        return {
          ...baseInput,
          closingReason,
          closingReasonNote: closingReasonNote.trim() || undefined,
        };
      case 'executive_order_issued':
        return {
          ...baseInput,
          issueDate: issueDate || eventDate,
          documentNumber: toEnglishDigits(documentNumber).trim() || undefined,
          executionOrderNumber:
            toEnglishDigits(documentNumber).trim() || undefined,
          executionOrderDate: issueDate || eventDate,
          executionAmountRials: executionAmountInput.trim()
            ? parseGroupedNumber(executionAmountInput)
            : undefined,
        };
      case 'installment_agreement':
        return {
          ...baseInput,
          documentNumber: toEnglishDigits(documentNumber).trim() || undefined,
          installmentAmountRials: parseGroupedNumber(installmentAmountInput),
          installmentCount: parseGroupedNumber(installmentCountInput),
          installmentStartDate: installmentStartDate || eventDate,
        };
      case 'lift_seizure':
        return {
          ...baseInput,
          documentNumber: toEnglishDigits(documentNumber).trim() || undefined,
        };
      case 'penalty_forgiveness_191':
        return {
          ...baseInput,
          documentNumber: toEnglishDigits(documentNumber).trim() || undefined,
          forgivenPenaltyRials: parseGroupedNumber(forgivenPenaltyInput),
        };
      case 'objection_216_executive':
        return {
          ...baseInput,
          documentNumber: toEnglishDigits(documentNumber).trim() || undefined,
        };
      case 'executive_verdict_216':
        return {
          ...baseInput,
          notificationDate: notificationDate || undefined,
          documentNumber: toEnglishDigits(documentNumber).trim() || undefined,
          executiveObjectionOutcome,
          finalAmountRials:
            executiveObjectionOutcome === 'cancel_adjust' &&
            executiveAdjustedAmountInput.trim()
              ? parseGroupedNumber(executiveAdjustedAmountInput)
              : undefined,
        };
      default:
        return baseInput;
    }
  }, [
    selectedType,
    eventDate,
    notificationDate,
    issueDate,
    documentNumber,
    description,
    outOfDeadlineNote,
    expertName,
    expertExecutionDate,
    expertResult,
    art238Outcome,
    effectiveEventFigures,
    hearingDate,
    hearingTime,
    hearingLocation,
    reinviteReasonKind,
    taxAdministrationApproved,
    verdictOutcome,
    primaryPostVerdictChoice,
    objector,
    residency,
    supremeOutcome,
    divanOutcome,
    directVerdictAccepted,
    closingReason,
    closingReasonNote,
    finalSheetPenaltiesRials,
    fsArt190,
    fsArt192,
    fsArt193Bal,
    fsArt193Books,
    fsArt272,
    isWithholdingFinalSheet,
    withholdingFinalInputs,
    isSalaryFinalSheet,
    salaryFinalInputs,
    isArticle169FinalSheet,
    article169FinalInputs,
    isPerformanceFinalSheet,
    performanceFinalInputs,
    executionAmountInput,
    installmentAmountInput,
    installmentCountInput,
    installmentStartDate,
    forgivenPenaltyInput,
    executiveObjectionOutcome,
    executiveAdjustedAmountInput,
    producesNewAssessment,
    newAssessmentNumber,
    newAssessmentIssueDate,
    newAssessmentNotificationDate,
    newAssessmentDueDate,
  ]);

  const requiresPairedBoardReinvite =
    isInsertBeforeMode &&
    targetAfterEvent?.type === 'board_verdict' &&
    selectedType === 'board_expert_order';

  const reinviteValidation = useMemo(() => {
    if (!requiresPairedBoardReinvite) return null;
    const simulatedAfterExpert: TaxCase = {
      ...contextTaxCase,
      events: [
        ...(contextTaxCase.events ?? []),
        {
          id: 'tmp_expert_preview',
          type: 'board_expert_order',
          eventDate: eventDate || defaultInsertEventDate,
          expertName: expertName.trim() || 'کارشناس',
          boardLevel: derived.boardLevel ?? 'primary',
          createdAt: new Date().toISOString(),
        },
      ],
    };
    return validateCaseEventInput(
      simulatedAfterExpert,
      {
        type: 'board_invite',
        eventDate: reinviteNotificationDate,
        notificationDate: reinviteNotificationDate,
        documentNumber: toEnglishDigits(reinviteDocumentNumber).trim() || undefined,
        hearingDate: reinviteHearingDate,
        hearingTime: toEnglishDigits(reinviteHearingTime).trim(),
        hearingLocation: reinviteHearingLocation.trim(),
      },
      todayStr,
    );
  }, [
    requiresPairedBoardReinvite,
    contextTaxCase,
    eventDate,
    defaultInsertEventDate,
    expertName,
    derived.boardLevel,
    reinviteNotificationDate,
    reinviteDocumentNumber,
    reinviteHearingDate,
    reinviteHearingTime,
    reinviteHearingLocation,
    todayStr,
  ]);

  const validationResult = useMemo(() => {
    if (!validationInput) {
      return {
        valid: false,
        fieldErrors: {form: 'اقدامی برای ثبت انتخاب نشده است.'},
        warnings: [],
        outOfDeadline: false,
      };
    }
    return validateCaseEventInput(contextTaxCase, validationInput, todayStr);
  }, [contextTaxCase, validationInput, todayStr]);

  const finalSheetSupremePreview = useMemo(() => {
    if (selectedType !== 'final_sheet_issued') return null;
    const baseNotif = notificationDate || issueDate;
    return {
      deadlineDate: addMonthsToJalaliString(
        baseNotif,
        DEADLINE_CONFIG.supremeCouncil.deadlineMonths,
      ),
      reminderDate: addMonthsToJalaliString(
        baseNotif,
        DEADLINE_CONFIG.supremeCouncil.reminderMonths,
      ),
    };
  }, [selectedType, notificationDate, issueDate]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const err = validateAttachmentFile(file);
    if (err) {
      setSubmitError(err);
      e.target.value = '';
      return;
    }
    setSubmitError('');
    setSelectedFile(file);
  };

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

  const saveCurrentStep = async (allowVoidIncompatibleDownstream = false) => {
    setShowErrors(true);
    setSubmitError('');
    setSaveSuccessMsg('');

    if (!selectedType || !validationInput) return;
    if (!validationResult.valid) {
      const firstErr = Object.values(validationResult.fieldErrors)[0];
      setSubmitError(firstErr || 'لطفاً خطاهای فرم را برطرف کنید.');
      return;
    }
    if (
      requiresPairedBoardReinvite &&
      reinviteValidation &&
      !reinviteValidation.valid
    ) {
      const firstErr = Object.values(reinviteValidation.fieldErrors)[0];
      setSubmitError(
        firstErr ||
          'لطفاً فیلدهای ابلاغ جلسه استماع هیأت پس از قرار را کامل کنید.',
      );
      return;
    }

    setIsSubmitting(true);
    try {
      let attachment: AttachmentMeta | undefined =
        isEditingPastEvent ? existingAttachment ?? undefined : undefined;
      if (selectedFile) {
        const attachmentId = createId('att');
        await saveAttachmentBlob(attachmentId, selectedFile);
        attachment = {
          id: attachmentId,
          fileName: selectedFile.name,
          mimeType: selectedFile.type || 'application/octet-stream',
          size: selectedFile.size,
          uploadedAt: new Date().toISOString(),
          stageLabel: EVENT_ACTION_CATALOG[selectedType]?.title,
        };
      }

      const isBoardEvent =
        selectedType === 'board_invite' ||
        selectedType === 'board_expert_order' ||
        selectedType === 'board_verdict';

      const eventPayload: TaxCaseEvent = {
        id:
          isEditingPastEvent && editingEvent
            ? editingEvent.id
            : createId('evt'),
        type: selectedType,
        eventDate: validationInput.eventDate,
        notificationDate: validationInput.notificationDate,
        issueDate: validationInput.issueDate,
        description: validationInput.description,
        objectionText: objectionText.trim() ? objectionText : undefined,
        attachment,
        figures: validationInput.figures,
        expertName: validationInput.expertName,
        expertExecutionDate: validationInput.expertExecutionDate,
        expertResult: validationInput.expertResult,
        art238Outcome: validationInput.art238Outcome,
        boardLevel: isBoardEvent ? derived.boardLevel ?? 'primary' : undefined,
        reinviteReasonKind:
          selectedType === 'board_invite' ? reinviteReasonKind : undefined,
        taxAdministrationApproved:
          selectedType === 'board_invite' &&
          reinviteReasonKind === 'taxpayer_request'
            ? taxAdministrationApproved
            : undefined,
        hearingDate: validationInput.hearingDate,
        hearingTime: validationInput.hearingTime,
        hearingLocation: validationInput.hearingLocation,
        verdictOutcome: validationInput.verdictOutcome,
        primaryPostVerdictChoice: validationInput.primaryPostVerdictChoice,
        objector: validationInput.objector,
        documentNumber: validationInput.documentNumber,
        newAssessmentNumber: validationInput.newAssessmentNumber,
        newAssessmentIssueDate: validationInput.newAssessmentIssueDate,
        newAssessmentNotificationDate:
          validationInput.newAssessmentNotificationDate,
        newAssessmentDueDate: validationInput.newAssessmentDueDate,
        finalAmountRials: validationInput.finalAmountRials,
        finalSheetPenaltiesRials: validationInput.finalSheetPenaltiesRials,
        finalSheetPenaltyBreakdown: validationInput.finalSheetPenaltyBreakdown,
        finalSheetWithholdingBreakdown:
          validationInput.finalSheetWithholdingBreakdown,
        finalSheetSalaryBreakdown: validationInput.finalSheetSalaryBreakdown,
        finalSheetArticle169Breakdown:
          validationInput.finalSheetArticle169Breakdown,
        finalSheetPerformanceBreakdown:
          validationInput.finalSheetPerformanceBreakdown,
        residency: validationInput.residency,
        supremeOutcome: validationInput.supremeOutcome,
        divanOutcome: validationInput.divanOutcome,
        directVerdictRequested: validationInput.directVerdictRequested,
        directVerdictAccepted: validationInput.directVerdictAccepted,
        closingReason: validationInput.closingReason,
        closingReasonNote: validationInput.closingReasonNote,
        executionOrderNumber: validationInput.executionOrderNumber,
        executionOrderDate: validationInput.executionOrderDate,
        executionAmountRials: validationInput.executionAmountRials,
        installmentAmountRials: validationInput.installmentAmountRials,
        installmentCount: validationInput.installmentCount,
        installmentStartDate: validationInput.installmentStartDate,
        forgivenPenaltyRials: validationInput.forgivenPenaltyRials,
        executiveObjectionOutcome: validationInput.executiveObjectionOutcome,
        outOfDeadline: validationResult.outOfDeadline || undefined,
        outOfDeadlineNote: validationResult.outOfDeadline
          ? outOfDeadlineNote.trim() || undefined
          : undefined,
        createdAt:
          isEditingPastEvent && editingEvent
            ? editingEvent.createdAt
            : new Date().toISOString(),
      };

      if (isInsertBeforeMode && targetAfterEvent && onInsertEventsBefore) {
        const eventsToInsert: TaxCaseEvent[] = [eventPayload];
        if (requiresPairedBoardReinvite) {
          eventsToInsert.push({
            id: createId('evt'),
            type: 'board_invite',
            eventDate: reinviteNotificationDate,
            notificationDate: reinviteNotificationDate,
            documentNumber:
              toEnglishDigits(reinviteDocumentNumber).trim() || undefined,
            boardLevel: derived.boardLevel ?? 'primary',
            hearingDate: reinviteHearingDate,
            hearingTime: toEnglishDigits(reinviteHearingTime).trim(),
            hearingLocation: reinviteHearingLocation.trim(),
            outOfDeadline: reinviteValidation?.outOfDeadline || undefined,
            createdAt: new Date().toISOString(),
          });
        }

        const res = onInsertEventsBefore(
          taxCase.id,
          targetAfterEvent.id,
          eventsToInsert,
          {allowVoidIncompatibleDownstream},
        );
        if (!res.ok) {
          if (
            res.incompatibleDownstreamCount &&
            res.incompatibleDownstreamCount > 0
          ) {
            setPendingBranchVoidCount(res.incompatibleDownstreamCount);
          }
          setSubmitError(res.error || 'خطا در درج مرحلهٔ میانی.');
          return;
        }
        onClose();
        return;
      }

      if (isEditingPastEvent && editingEvent && onUpdateEvent) {
        const res = onUpdateEvent(taxCase.id, editingEvent.id, eventPayload, {
          allowVoidIncompatibleDownstream,
        });
        if (!res.ok) {
          if (
            res.incompatibleDownstreamCount &&
            res.incompatibleDownstreamCount > 0
          ) {
            setPendingBranchVoidCount(res.incompatibleDownstreamCount);
          }
          setSubmitError(res.error || 'خطا در ذخیرهٔ تغییرات این مرحله.');
          return;
        }
        setPendingBranchVoidCount(0);
        setSelectedFile(null);
        setExistingAttachment(eventPayload.attachment ?? null);
        setSaveSuccessMsg(
          res.voidedDownstreamCount && res.voidedDownstreamCount > 0
            ? `تغییرات ذخیره شد (${toPersianDigits(res.voidedDownstreamCount)} مرحلهٔ ناسازگار بعدی بایگانی شد).`
            : 'تغییرات این مرحله با موفقیت ذخیره شد.',
        );
        return;
      }

      onAppendEvent(taxCase.id, eventPayload);
      onClose();
    } catch {
      setSubmitError('خطا در ذخیره‌سازی رویداد یا فایل پیوست. دوباره تلاش کنید.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await saveCurrentStep(false);
  };

  const lastActiveEvent =
    tipDerived.activeEvents.length > 0
      ? tipDerived.activeEvents[tipDerived.activeEvents.length - 1]
      : null;

  // Determine the concise 3-chip summary strip
  const stageChipText = `مرحله ${toPersianDigits(derived.stepIndex + 1)} از ۵: ${derived.statusLabel}`;
  const timingChipText = derived.informationalDeadline?.date
    ? `اطلاع‌رسانی: تا ${toPersianDigits(derived.informationalDeadline.date)}`
    : derived.nextDeadline.date
      ? `مهلت: ${toPersianDigits(derived.nextDeadline.date)}`
      : derived.nextDeadline.label;

  // Financial fields split: primary fields (درآمد مشمول و مالیات متعلق؛ در تعدیل رأی هیأت به همراه بخشودگی مالیاتی) upfront, rest expandable
  const allFormFields = formConfig?.fields ?? [];
  const primaryFieldKeys = new Set<FinancialFieldKey>(
    isBoardVerdictAdjust
      ? ['taxableIncomeRials', 'assessedTaxRials', 'taxExemptionRials']
      : ['taxableIncomeRials', 'assessedTaxRials'],
  );
  const primaryFormFields = allFormFields.filter((f) =>
    primaryFieldKeys.has(f.key),
  );
  const secondaryFormFields = allFormFields.filter(
    (f) => !primaryFieldKeys.has(f.key),
  );

  // Whether an explicit documentNumber field is mandatory right now
  const requiresDocumentNumber =
    selectedType === 'final_sheet_issued' ||
    selectedType === 'supreme_complaint' ||
    selectedType === 'amended_assessment_issued' ||
    selectedType === 'executive_order_issued' ||
    selectedType === 'objection_216_executive' ||
    selectedType === 'executive_verdict_216' ||
    isBoardVerdictAdjust;

  // Preview message above submit buttons
  const activePreviewText = activeOption?.previewText ?? '';

  const showMultipleChoiceCards = visibleOptions.length > 1;
  const displayQuestion = isGuidedArt251VerdictStage
    ? 'رأی هیأت ۲۵۱ مکرر چه بود؟'
    : isDualTrackStage
      ? 'الان چه اتفاقی برای این پرونده افتاده است؟'
      : stageSpec.question;

  return (
    <div
      ref={dialogRef}
      tabIndex={-1}
      className="fixed inset-0 z-[55] w-screen h-dvh bg-[var(--p-bg)] text-[var(--p-text)] flex flex-col overflow-hidden focus:outline-none"
      role="dialog"
      aria-modal="true"
      aria-label="روند پیگیری پرونده مالیاتی"
    >
      {/* Full-Width Compact Header */}
      <header className="shrink-0 bg-[var(--p-surface-card)] border-b border-[var(--p-border)] px-4 sm:px-8 py-3">
        <div className="w-full flex flex-wrap items-center justify-between gap-3">
          {/* Right: Case Identity */}
          <div className="min-w-0">
            <p className="text-[11px] sm:text-xs text-[var(--p-text-muted)] truncate">
              {businessName} · {taxCase.taxType}
              {taxCase.season ? ` (${taxCase.season})` : ''} ·{' '}
              <span className="font-mono-num">
                {toPersianDigits(taxCase.fiscalYear)}
              </span>
            </p>
            <h2 className="text-sm sm:text-base font-extrabold text-[var(--p-text)] truncate">
              {formatDocumentTitle(taxCase)} شماره{' '}
              <span className="font-mono-num">
                {taxCase.documentNumber
                  ? toPersianDigits(taxCase.documentNumber)
                  : '—'}
              </span>
            </h2>
          </div>

          {/* Center/Left: 3 Status Chips + "..." Overflow Menu + Close */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <span className="inline-flex items-center rounded-lg bg-[var(--p-surface-container)] border border-[var(--p-primary)]/25 px-3 py-1 text-[11px] font-bold text-[var(--p-primary-text)]">
              {stageChipText}
            </span>
            <span className="inline-flex items-center rounded-lg bg-[var(--p-surface-low)] border border-[var(--p-border)] px-3 py-1 text-[11px] font-mono-num text-[var(--p-text-muted)]">
              {timingChipText}
            </span>

            {/* "..." Overflow Menu */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setMenuOpen((v) => !v)}
                aria-label="گزینه‌های بیشتر پرونده"
                className="w-9 h-8 rounded-lg border border-[var(--p-border)] bg-[var(--p-surface-card)] flex items-center justify-center text-[var(--p-text-muted)] hover:text-[var(--p-text)] hover:bg-[var(--p-surface-low)] transition-colors"
              >
                <MoreHorizontal className="w-4 h-4" />
              </button>

              {menuOpen && (
                <>
                  <div
                    className="fixed inset-0 z-10"
                    onClick={() => setMenuOpen(false)}
                  />
                  <div className="absolute left-0 mt-1.5 w-52 z-20 rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-card)] shadow-lg py-1.5 text-xs">
                    {lastActiveEvent && onVoidLastEvent && (
                      <button
                        type="button"
                        onClick={() => {
                          setMenuOpen(false);
                          setVoidError('');
                          setVoidPanelOpen((v) => !v);
                        }}
                        className="w-full text-right px-3.5 py-2 flex items-center gap-2 font-semibold text-[var(--p-warning-text)] hover:bg-[var(--p-warning-bg)]"
                      >
                        <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                        <span>برگشت آخرین اقدام</span>
                      </button>
                    )}
                    {tipDerived.allEventsNewestFirst.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setMenuOpen(false);
                          setHistoryOpen((v) => !v);
                        }}
                        className="w-full text-right px-3.5 py-2 flex items-center gap-2 font-semibold text-[var(--p-text)] hover:bg-[var(--p-surface-low)]"
                      >
                        <History className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          {historyOpen
                            ? 'بستن سوابق رویدادها'
                            : `مشاهده رویدادها (${toPersianDigits(tipDerived.allEventsNewestFirst.length)})`}
                        </span>
                      </button>
                    )}
                    {onRequestDeleteCase && (
                      <button
                        type="button"
                        onClick={() => {
                          setMenuOpen(false);
                          onRequestDeleteCase(taxCase);
                        }}
                        className="w-full text-right px-3.5 py-2 flex items-center gap-2 font-semibold text-[var(--p-error-text)] hover:bg-[var(--p-error-bg)]"
                      >
                        <Trash2 className="w-3.5 h-3.5 shrink-0" />
                        <span>حذف پرونده</span>
                      </button>
                    )}
                    <div className="my-1 border-t border-[var(--p-border)]" />
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        onClose();
                      }}
                      className="w-full text-right px-3.5 py-2 flex items-center gap-2 font-semibold text-[var(--p-text-muted)] hover:bg-[var(--p-surface-low)]"
                    >
                      <X className="w-3.5 h-3.5 shrink-0" />
                      <span>بستن پنجره</span>
                    </button>
                  </div>
                </>
              )}
            </div>

            {onOpenSpecialistReferral && (
              <SpecialistReferralButton
                compact
                count={taxCase.specialistReferrals?.length ?? 0}
                onClick={() => onOpenSpecialistReferral(taxCase)}
              />
            )}

            <button
              type="button"
              onClick={onClose}
              aria-label="بستن"
              className="h-8 px-2.5 rounded-lg border border-[var(--p-border)] bg-[var(--p-surface-card)] inline-flex items-center gap-1 text-xs font-semibold text-[var(--p-text)] hover:bg-[var(--p-surface-low)] transition-colors"
            >
              <X className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">بستن</span>
            </button>
          </div>
        </div>
      </header>

      {/* Step Navigation Bar: Previous / Current Step Indicator / Next */}
      <div className="shrink-0 bg-[var(--p-surface-low)] border-b border-[var(--p-border)] px-4 sm:px-8 py-2 flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() =>
            goToCursor(
              isInsertBeforeMode ? Math.max(0, clampedCursor - 1) : clampedCursor - 1,
            )
          }
          disabled={clampedCursor <= 0}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-card)] px-3 py-1.5 text-xs font-bold text-[var(--p-text)] hover:bg-[var(--p-surface-container)] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
        >
          <ChevronRight className="w-4 h-4 shrink-0" />
          <span>مرحلهٔ قبلی</span>
        </button>

        <div className="flex flex-wrap items-center justify-center gap-2 text-xs">
          {isInsertBeforeMode && targetAfterEvent ? (
            <>
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--p-tertiary-bg)] border border-[var(--p-tertiary)]/35 px-3 py-1 font-bold text-[var(--p-tertiary-text)]">
                <span>
                  درج مرحلهٔ فراموش‌شده پیش از «
                  {getCaseEventDisplayTitle(
                    targetAfterEvent,
                    tipActiveEvents.slice(0, clampedCursor),
                  )}
                  » ({toPersianDigits(targetAfterEvent.eventDate)})
                </span>
              </span>
              <button
                type="button"
                onClick={() => goToCursor(clampedCursor)}
                className="text-[11px] font-bold text-[var(--p-primary-text)] underline underline-offset-4 hover:opacity-80"
              >
                انصراف از درج و ویرایش همین مرحله
              </button>
            </>
          ) : isEditingPastEvent && editingEvent ? (
            <>
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--p-warning-bg)] border border-[var(--p-warning)]/35 px-3 py-1 font-bold text-[var(--p-warning-text)]">
                <span>
                  ویرایش:{' '}
                  {getCaseEventDisplayTitle(
                    editingEvent,
                    tipActiveEvents.slice(0, clampedCursor),
                  )}
                </span>
              </span>
              {tipActiveEvents.length - clampedCursor > 1 && (
                <button
                  type="button"
                  onClick={() => goToCursor(tipActiveEvents.length)}
                  className="text-[11px] font-bold text-[var(--p-primary-text)] underline underline-offset-4 hover:opacity-80"
                >
                  رفتن به مرحلهٔ فعلی
                </button>
              )}
            </>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--p-surface-card)] border border-[var(--p-border)] px-3 py-1 font-bold text-[var(--p-text)]">
              {tipActiveEvents.length === 0
                ? `ثبت رویداد · ${derived.statusLabel}`
                : (derived.stageId === 'closed' ||
                      derived.stageId === 'awaiting_amended_assessment') &&
                    derived.allowedActions.length === 0
                  ? derived.stageId === 'awaiting_amended_assessment'
                    ? 'در انتظار صدور برگ تشخیص یا مطالبه اصلاحی'
                    : 'وضعیت نهایی پرونده (مختومه)'
                  : `ثبت رویداد جدید · ${derived.statusLabel}`}
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={() =>
            goToCursor(isInsertBeforeMode ? clampedCursor : clampedCursor + 1)
          }
          disabled={!isInsertBeforeMode && clampedCursor >= tipActiveEvents.length}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-card)] px-3 py-1.5 text-xs font-bold text-[var(--p-text)] hover:bg-[var(--p-surface-container)] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
        >
          <span>
            {isInsertBeforeMode
              ? 'مشاهده و ویرایش همین مرحله'
              : clampedCursor === tipActiveEvents.length - 1
                ? 'مرحلهٔ فعلی (ثبت جدید)'
                : 'مرحلهٔ بعدی'}
          </span>
          <ChevronLeft className="w-4 h-4 shrink-0" />
        </button>
      </div>

      {/* Main Content: Full Screen Width, Zero Vertical Scroll on Desktop */}
      <form
        onSubmit={handleSubmit}
        className="flex-1 min-h-0 flex flex-col overflow-hidden"
      >
        <div className="flex-1 min-h-0 overflow-y-auto [scrollbar-gutter:stable] px-3 sm:px-6 py-3 sm:py-4">
          <div className="min-h-full flex flex-col gap-2.5">
          {/* Optional Floating Drawers from "..." menu */}
          {(voidPanelOpen || historyOpen) && (
            <div className="shrink-0 space-y-2">
              {voidPanelOpen && lastActiveEvent && (
                <div className="rounded-2xl border border-[var(--p-warning)]/40 bg-[var(--p-warning-bg)] px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
                  <p className="text-xs font-bold text-[var(--p-warning-text)]">
                    برگشت آخرین اقدام:{' '}
                    {EVENT_ACTION_CATALOG[lastActiveEvent.type]?.title} (بدون
                    حذف فیزیکی)
                  </p>
                  <div className="flex flex-1 min-w-[260px] items-center gap-2">
                    <input
                      type="text"
                      value={voidReason}
                      onChange={(e) => {
                        setVoidReason(e.target.value);
                        setVoidError('');
                      }}
                      placeholder="دلیل برگشت آخرین اقدام..."
                      className="flex-1 rounded-xl border border-[var(--p-warning)]/40 bg-[var(--p-surface-card)] px-3 py-1.5 text-xs text-[var(--p-text)] focus:outline-none focus:ring-2 focus:ring-[var(--p-warning)]/40"
                    />
                    <button
                      type="button"
                      onClick={handleConfirmVoid}
                      className="rounded-xl bg-[var(--p-warning)] hover:opacity-90 text-white px-3 py-1.5 text-xs font-bold shrink-0"
                    >
                      تأیید برگشت
                    </button>
                    <button
                      type="button"
                      onClick={() => setVoidPanelOpen(false)}
                      className="rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-card)] text-[var(--p-text)] px-3 py-1.5 text-xs shrink-0 hover:bg-[var(--p-surface-low)]"
                    >
                      انصراف
                    </button>
                  </div>
                  {voidError && (
                    <p className="w-full text-xs font-bold text-[var(--p-error-text)]">
                      {voidError}
                    </p>
                  )}
                </div>
              )}

              {historyOpen && tipDerived.allEventsNewestFirst.length > 0 && (
                <div className="rounded-2xl bg-[var(--p-surface-card)] border border-[var(--p-border)] px-4 py-2.5 max-h-32 overflow-y-auto space-y-1">
                  <div className="flex items-center justify-between text-[11px] font-bold text-[var(--p-text-muted)] pb-1">
                    <span>سوابق رویدادهای پرونده (برای ویرایش روی مرحله کلیک کنید)</span>
                    <button
                      type="button"
                      onClick={() => setHistoryOpen(false)}
                      className="text-[var(--p-text-muted)] hover:text-[var(--p-text)]"
                    >
                      بستن
                    </button>
                  </div>
                  {tipDerived.allEventsNewestFirst.map((evt, idx) => {
                    const activeIdx = tipActiveEvents.findIndex(
                      (a) => a.id === evt.id,
                    );
                    return (
                      <div
                        key={evt.id}
                        className={`flex flex-wrap items-center justify-between gap-2 text-[11px] pb-1 last:pb-0 border-b last:border-b-0 border-[var(--p-border)]/60 ${
                          evt.voided ? 'opacity-60 line-through' : ''
                        }`}
                      >
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-bold text-[var(--p-primary-text)] tabular-nums">
                            {toPersianDigits(
                              tipDerived.allEventsNewestFirst.length - idx,
                            )}
                            .
                          </span>
                          <span className="font-bold text-[var(--p-text)]">
                            {EVENT_ACTION_CATALOG[evt.type]?.title ?? evt.type}
                          </span>
                          <span className="font-mono-num text-[var(--p-text-muted)]">
                            · {toPersianDigits(evt.eventDate)}
                          </span>
                          {evt.voided && (
                            <span className="text-[10px] font-bold text-[var(--p-warning-text)] no-underline">
                              (برگشت‌خورده: {evt.voidReason})
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2.5">
                          {activeIdx !== -1 && (
                            <button
                              type="button"
                              onClick={() => {
                                goToCursor(activeIdx);
                                setHistoryOpen(false);
                              }}
                              className="text-[10px] font-bold text-[var(--p-primary-text)] hover:underline"
                            >
                              {activeIdx === clampedCursor
                                ? 'در حال ویرایش'
                                : 'ویرایش این مرحله'}
                            </button>
                          )}
                          {evt.attachment && onPreviewAttachment && (
                            <button
                              type="button"
                              onClick={() => onPreviewAttachment(evt.attachment!)}
                              className="inline-flex items-center gap-1 text-[10px] font-bold text-[var(--p-tertiary-text)] hover:underline"
                            >
                              <Eye className="w-3 h-3" />
                              <span>مشاهده سند</span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Closed Stage or Active Two-Column / Full-Width Stage Body */}
          {(derived.stageId === 'closed' || derived.stageId === 'awaiting_amended_assessment') && derived.allowedActions.length === 0 ? (
            <div className="my-auto flex items-center justify-center py-2">
              <div className="w-full max-w-2xl rounded-2xl border border-[var(--p-border)] bg-[var(--p-surface-card)] p-8 text-center space-y-4 shadow-sm">
                <h3 className="text-lg font-extrabold text-[var(--p-text)]">
                  {displayQuestion}
                </h3>
                <p className="text-sm text-[var(--p-text-muted)]">
                  دلیل ختم پرونده:{' '}
                  <strong className="text-[var(--p-text)]">{derived.closingReason || 'قطعی شد'}</strong>.
                  می‌توانید با دکمهٔ «مرحلهٔ قبلی» به مراحل ثبت‌شدهٔ قبلی بروید
                  و آن‌ها را همان‌جا ویرایش کنید.
                </p>
                {tipActiveEvents.length > 0 && (
                  <button
                    type="button"
                    onClick={() => goToCursor(tipActiveEvents.length - 1)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--p-primary)] hover:bg-[var(--p-primary-hover)] text-[var(--p-on-primary)] px-4 py-2 text-xs font-bold transition-colors"
                  >
                    <ChevronRight className="w-4 h-4" />
                    <span>بازگشت و ویرایش آخرین مرحله</span>
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div
              className={`w-full my-auto ${
                showMultipleChoiceCards
                  ? 'grid grid-cols-1 lg:grid-cols-12 gap-3 lg:gap-4 items-start'
                  : 'flex flex-col gap-3'
              }`}
            >
              {/* RIGHT COLUMN (or Top Heading when single option): Question + Radio Options */}
              {(() => {
                const visibleNotes =
                  selectedType === 'final_sheet_issued' ||
                  derived.stageId === 'awaiting_final_sheet'
                    ? derived.notes.filter(
                        (n) =>
                          n !== STAGE_LEGAL_NOTES.boardInviteMinGapWarning,
                      )
                    : derived.notes;
                const hasNotes =
                  Boolean(derived.pendingNoActionProposal) ||
                  visibleNotes.length > 0;
                if (
                  !showMultipleChoiceCards &&
                  !displayQuestion &&
                  !hasNotes
                ) {
                  return null;
                }
                return (
                  <div
                    className={
                      showMultipleChoiceCards
                        ? 'lg:col-span-5 space-y-2'
                        : 'w-full space-y-1.5'
                    }
                  >
                    {displayQuestion && (
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-sm sm:text-base font-extrabold text-[var(--p-text)]">
                          {displayQuestion}
                        </h3>
                      </div>
                    )}

                    {isGuidedArt251VerdictStage && (
                      <div className="rounded-xl border border-[var(--p-warning)]/40 bg-[var(--p-warning-bg)] px-3 py-2 flex items-start gap-2 text-[11px] font-bold text-[var(--p-warning-text)]">
                        <AlertTriangle className="w-4 h-4 text-[var(--p-warning)] shrink-0 mt-0.5" />
                        <span>
                          توجه به مهلت ۱ ماههٔ شورای عالی مالیاتی: طرح ماده ۲۵۱
                          مکرر، مهلت اعتراض به شورای عالی را متوقف نمی‌کند
                          {derived.nextDeadline.kind === 'user_action' &&
                          derived.nextDeadline.date
                            ? ` (سررسید: ${toPersianDigits(derived.nextDeadline.date)})`
                            : ''}
                          . اگر هنوز رأی ۲۵۱ مکرر صادر نشده، از گزینهٔ ثبت
                          زودهنگام زیر استفاده کنید.
                        </span>
                      </div>
                    )}

                    {hasNotes && (
                      <div className="rounded-xl bg-[var(--p-surface-low)] border border-[var(--p-border)] px-2.5 py-1.5 space-y-0.5 text-[10px] text-[var(--p-text)]">
                        {derived.pendingNoActionProposal && (
                          <p className="flex items-center gap-1.5 font-bold text-[var(--p-warning-text)]">
                            <BellRing className="w-3.5 h-3.5 shrink-0" />
                            <span>
                              مهلت اعتراض سپری شده است؛ در صورت عدم اعتراض،
                              گزینهٔ «مهلت گذشت و اقدامی نشد» را انتخاب کنید.
                            </span>
                          </p>
                        )}
                        {visibleNotes.map((n) => (
                          <p
                            key={n}
                            className="flex items-start gap-1.5 text-[var(--p-text-muted)]"
                          >
                            <Info className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[var(--p-primary-text)]" />
                            <span>{n}</span>
                          </p>
                        ))}
                      </div>
                    )}

                {showMultipleChoiceCards && (
                  <div
                    className="space-y-3"
                    role="radiogroup"
                    aria-label={displayQuestion}
                  >
                    {(() => {
                      const renderOptionCard = (opt: StageQuestionOption) => {
                        const selected = activeOption?.id === opt.id;
                        return (
                          <div key={opt.id} className="space-y-1.5">
                            <button
                              type="button"
                              role="radio"
                              aria-checked={selected}
                              onClick={() => handleSelectOption(opt)}
                              className={`w-full text-right rounded-xl border px-3 py-2 flex items-center justify-between gap-2 transition-all ${
                                selected
                                  ? 'border-[var(--p-primary)] bg-[var(--p-surface-container)] ring-1 ring-[var(--p-primary)]'
                                  : 'border-[var(--p-border)] bg-[var(--p-surface-card)] hover:border-[var(--p-primary)]/60 hover:bg-[var(--p-surface-low)]'
                              }`}
                            >
                              <div className="min-w-0 space-y-0">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className={`text-xs font-extrabold ${selected ? 'text-[var(--p-primary-text)]' : 'text-[var(--p-text)]'}`}>
                                    {opt.title}
                                  </span>
                                  {opt.badgeText && (
                                    <span className="rounded-md bg-[var(--p-primary)] text-[var(--p-on-primary)] px-1 py-0.5 text-[9px] font-bold">
                                      {opt.badgeText}
                                    </span>
                                  )}
                                </div>
                                <p className="text-[10px] text-[var(--p-text-muted)]">
                                  {opt.subtitle}
                                </p>
                              </div>

                              <span
                                aria-hidden="true"
                                className={`w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 transition-colors ${
                                  selected
                                    ? 'border-[var(--p-primary)] bg-[var(--p-primary)]'
                                    : 'border-[var(--p-border)] bg-transparent'
                                }`}
                              >
                                {selected && (
                                  <span className="w-1.5 h-1.5 rounded-full bg-[var(--p-on-primary)]" />
                                )}
                              </span>
                            </button>

                            {opt.id === 'art251_verdict_dual' && selected && (
                              <div className="mr-3 pr-3 border-r-2 border-[var(--p-primary)]/35 space-y-1.5 py-1">
                                <p className="text-[11px] font-bold text-[var(--p-text)]">
                                  نتیجه چه بود؟
                                </p>
                                <div className="grid grid-cols-1 gap-1.5">
                                  {[
                                    {
                                      value: 'confirm_as_is' as const,
                                      label: 'تأیید عین (فقط ۲۵۱ مکرر بسته می‌شود)',
                                    },
                                    {
                                      value: 'adjust' as const,
                                      label: 'تعدیل مالیات (انتقال به برگ قطعی اصلاحی)',
                                    },
                                  ].map((choice) => {
                                    const active =
                                      art251VerdictOutcomeChoice === choice.value;
                                    return (
                                      <button
                                        key={choice.value}
                                        type="button"
                                        onClick={() =>
                                          setArt251VerdictOutcomeChoice(
                                            choice.value,
                                          )
                                        }
                                        className={`w-full text-right rounded-lg border px-2.5 py-1.5 text-[11px] font-bold flex items-center gap-2 transition-colors ${
                                          active
                                            ? 'border-[var(--p-primary)] bg-[var(--p-surface-container)] text-[var(--p-primary-text)]'
                                            : 'border-[var(--p-border)] bg-[var(--p-surface-card)] text-[var(--p-text-muted)] hover:bg-[var(--p-surface-low)]'
                                        }`}
                                      >
                                        <span
                                          className={`w-3 h-3 rounded-full border-2 flex items-center justify-center shrink-0 ${
                                            active
                                              ? 'border-[var(--p-primary)] bg-[var(--p-primary)]'
                                              : 'border-[var(--p-border)]'
                                          }`}
                                        >
                                          {active && (
                                            <span className="w-1 h-1 rounded-full bg-[var(--p-on-primary)]" />
                                          )}
                                        </span>
                                        <span>{choice.label}</span>
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      };

                      if (isGuidedArt251VerdictStage) {
                        const earlySupremeOpt =
                          guidedArt251SecondaryOptions.find(
                            (o) => o.eventType === 'supreme_complaint',
                          );
                        const otherSecondaryOpts =
                          guidedArt251SecondaryOptions.filter(
                            (o) => o.eventType !== 'supreme_complaint',
                          );
                        return (
                          <>
                            <div className="space-y-1.5">
                              {guidedArt251PrimaryOptions.map(renderOptionCard)}
                            </div>
                            {earlySupremeOpt && (
                              <div className="pt-1.5 border-t border-[var(--p-border)]/70 space-y-1.5">
                                <button
                                  type="button"
                                  role="radio"
                                  aria-checked={
                                    activeOption?.id === earlySupremeOpt.id
                                  }
                                  onClick={() =>
                                    handleSelectOption(earlySupremeOpt)
                                  }
                                  className={`w-full text-right rounded-xl border px-3 py-2 flex items-center justify-between gap-2 transition-all ${
                                    activeOption?.id === earlySupremeOpt.id
                                      ? 'border-[var(--p-primary)] bg-[var(--p-surface-container)] ring-1 ring-[var(--p-primary)]'
                                      : 'border-dashed border-[var(--p-warning)]/60 bg-[var(--p-warning-bg)]/45 hover:bg-[var(--p-warning-bg)]/75'
                                  }`}
                                >
                                  <div className="min-w-0 space-y-0.5">
                                    <span className="block text-xs font-bold underline underline-offset-4 text-[var(--p-primary-text)]">
                                      {earlySupremeOpt.title}
                                    </span>
                                    <span className="block text-[10px] text-[var(--p-text-muted)]">
                                      {earlySupremeOpt.subtitle}
                                    </span>
                                  </div>
                                  <span
                                    aria-hidden="true"
                                    className={`w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 transition-colors ${
                                      activeOption?.id === earlySupremeOpt.id
                                        ? 'border-[var(--p-primary)] bg-[var(--p-primary)]'
                                        : 'border-[var(--p-warning)]/70 bg-transparent'
                                    }`}
                                  >
                                    {activeOption?.id ===
                                      earlySupremeOpt.id && (
                                      <span className="w-1.5 h-1.5 rounded-full bg-[var(--p-on-primary)]" />
                                    )}
                                  </span>
                                </button>
                              </div>
                            )}
                            {otherSecondaryOpts.length > 0 && (
                              <div className="space-y-1.5 pt-1 border-t border-[var(--p-border)]/70">
                                <p className="text-[11px] font-bold text-[var(--p-text-muted)] px-1">
                                  سایر اقدامات مجاز
                                </p>
                                {otherSecondaryOpts.map(renderOptionCard)}
                              </div>
                            )}
                          </>
                        );
                      }

                      if (!isDualTrackStage) {
                        return (
                          <div className="space-y-1.5">
                            {visibleOptions.map(renderOptionCard)}
                          </div>
                        );
                      }

                      return (
                        <>
                          {mainTrackOptions.length > 0 && (
                            <div className="space-y-1.5">
                              <p className="text-[11px] font-bold text-[var(--p-text-muted)] px-1">
                                ادامهٔ مسیر اصلی (شورا / دیوان / ختم)
                              </p>
                              {mainTrackOptions.map(renderOptionCard)}
                            </div>
                          )}
                          <div className="space-y-1.5 pt-1 border-t border-[var(--p-border)]/70">
                            <p className="text-[11px] font-bold text-[var(--p-text-muted)] px-1">
                              رسیدگی ماده ۲۵۱ مکرر (هم‌زمان و مستقل)
                            </p>
                            {art251TrackOptions.length > 0 ? (
                              art251TrackOptions.map(renderOptionCard)
                            ) : (
                              <p className="rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] px-3 py-2 text-[11px] text-[var(--p-text-muted)] flex items-center gap-1.5">
                                <Info className="w-3.5 h-3.5 shrink-0 text-[var(--p-primary-text)]" />
                                <span>
                                  {derived.art251TrackStatus ===
                                  'suspended_for_divan'
                                    ? 'ماده ۲۵۱ مکرر ثبت شده و تا صدور رأی دیوان متوقف است.'
                                    : derived.art251TrackStatus ===
                                        'verdict_confirmed'
                                      ? 'رأی تأیید عین ماده ۲۵۱ مکرر قبلاً ثبت شده است؛ مسیر اصلی باز است.'
                                      : 'رأی تعدیل ماده ۲۵۱ مکرر قبلاً ثبت شده است.'}
                                </span>
                              </p>
                            )}
                          </div>
                        </>
                      );
                    })()}
                  </div>
                )}
                    </div>
                  );
                })()}

              {/* LEFT COLUMN (or Full-Width Form Grid): Progressive Fields + Preview Banner */}
              {selectedType && (
                <div
                  className={`${
                    showMultipleChoiceCards ? 'lg:col-span-7' : 'w-full'
                  } rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-card)] p-3 sm:p-4 space-y-2.5 shadow-sm`}
                >
                  {/* Out-of-deadline warning */}
                  {validationResult.warnings.length > 0 && (
                    <div className="rounded-xl border border-[var(--p-warning)]/40 bg-[var(--p-warning-bg)] p-2.5 flex flex-wrap items-center gap-2.5">
                      {validationResult.warnings.map((w) => (
                        <div
                          key={w}
                          className="flex items-center gap-1.5 text-xs font-bold text-[var(--p-warning-text)]"
                        >
                          <AlertTriangle className="w-4 h-4 text-[var(--p-warning)] shrink-0" />
                          <span>{w} — ثبت بلامانع است.</span>
                        </div>
                      ))}
                      {validationResult.outOfDeadline && (
                        <input
                          type="text"
                          value={outOfDeadlineNote}
                          onChange={(e) => setOutOfDeadlineNote(e.target.value)}
                          placeholder="توضیح علت اقدام خارج از مهلت (اختیاری)..."
                          className="flex-1 min-w-[200px] rounded-xl border border-[var(--p-warning)]/40 bg-[var(--p-surface-card)] px-3 py-1.5 text-xs text-[var(--p-text)] focus:outline-none focus:ring-2 focus:ring-[var(--p-warning)]/40"
                        />
                      )}
                    </div>
                  )}

                  {/* Option-specific fields */}
                  {selectedType === 'board_primary_post_verdict' &&
                    primaryPostVerdictChoice === 'objection' && (
                      <div>
                        <label className="block text-xs font-bold text-[var(--p-text)] mb-1.5">
                          طرف معترض *
                        </label>
                        <div className="grid grid-cols-2 gap-2.5">
                          {(['مودی', 'اداره'] as const).map((party) => (
                            <button
                              key={party}
                              type="button"
                              onClick={() => setObjector(party)}
                              className={`rounded-xl border px-3 py-2 text-xs font-bold transition-colors ${
                                objector === party
                                  ? 'border-[var(--p-primary)] bg-[var(--p-primary)] text-[var(--p-on-primary)]'
                                  : 'border-[var(--p-border)] bg-[var(--p-surface-low)] text-[var(--p-text)] hover:border-[var(--p-primary)]/60'
                              }`}
                            >
                              {party}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                  {(selectedType === 'divan_complaint' ||
                    selectedType === 'divan_recomplaint') && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 items-end">
                      <div>
                        <label className="block text-xs font-bold text-[var(--p-text)] mb-1.5">
                          وضعیت اقامت شاکی *
                        </label>
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => setResidency('inside')}
                            className={`rounded-xl border px-3 py-2 text-xs font-bold transition-colors ${
                              residency === 'inside'
                                ? 'border-[var(--p-primary)] bg-[var(--p-primary)] text-[var(--p-on-primary)]'
                                : 'border-[var(--p-border)] bg-[var(--p-surface-low)] text-[var(--p-text)] hover:border-[var(--p-primary)]/60'
                            }`}
                          >
                            مقیم داخل (۳ ماه)
                          </button>
                          <button
                            type="button"
                            onClick={() => setResidency('outside')}
                            className={`rounded-xl border px-3 py-2 text-xs font-bold transition-colors ${
                              residency === 'outside'
                                ? 'border-[var(--p-primary)] bg-[var(--p-primary)] text-[var(--p-on-primary)]'
                                : 'border-[var(--p-border)] bg-[var(--p-surface-low)] text-[var(--p-text)] hover:border-[var(--p-primary)]/60'
                            }`}
                          >
                            مقیم خارج (۶ ماه)
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  {selectedType === 'case_closed' && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-bold text-[var(--p-text)] mb-1">
                          دلیل مختومه شدن پرونده *
                        </label>
                        <select
                          value={closingReason}
                          onChange={(e) =>
                            setClosingReason(e.target.value as CaseClosingReason)
                          }
                          className="w-full rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] px-3 py-2 text-xs text-[var(--p-text)] min-h-[38px] focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]/40 focus:border-[var(--p-primary)]"
                        >
                          {CASE_CLOSING_REASONS.map((reason) => (
                            <option key={reason} value={reason}>
                              {reason}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-[var(--p-text)] mb-1">
                          توضیح تکمیلی (اختیاری)
                        </label>
                        <input
                          type="text"
                          value={closingReasonNote}
                          onChange={(e) => setClosingReasonNote(e.target.value)}
                          className="w-full rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] px-3 py-2 text-xs text-[var(--p-text)] min-h-[38px] focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]/40 focus:border-[var(--p-primary)]"
                        />
                      </div>
                    </div>
                  )}

                  {selectedType === 'executive_order_issued' && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-bold text-[var(--p-text)] mb-1">
                          مبلغ مورد اجرا (ریال — اختیاری)
                        </label>
                        <FormattedNumberInput
                          value={executionAmountInput}
                          onChange={setExecutionAmountInput}
                          placeholder={String(derived.effectiveDebtRials || 0)}
                          className="w-full rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] px-3 py-2 text-xs font-mono-num text-left text-[var(--p-text)] min-h-[38px] focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]/40 focus:border-[var(--p-primary)]"
                        />
                        {showErrors &&
                          validationResult.fieldErrors.executionAmountRials && (
                            <p className="text-[11px] text-[var(--p-error-text)] mt-1">
                              {validationResult.fieldErrors.executionAmountRials}
                            </p>
                          )}
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-[var(--p-text)] mb-1">
                          تاریخ صدور برگ اجرایی *
                        </label>
                        <JalaliDatePicker
                          value={issueDate}
                          onChange={setIssueDate}
                          placeholder="انتخاب تاریخ..."
                          ariaLabel="تاریخ صدور برگ اجرایی"
                        />
                      </div>
                    </div>
                  )}

                  {selectedType === 'installment_agreement' && (
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-xs font-bold text-[var(--p-text)] mb-1">
                          مبلغ هر قسط / تقسیط (ریال) *
                        </label>
                        <FormattedNumberInput
                          value={installmentAmountInput}
                          onChange={setInstallmentAmountInput}
                          className="w-full rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] px-3 py-2 text-xs font-mono-num text-left text-[var(--p-text)] min-h-[38px] focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]/40 focus:border-[var(--p-primary)]"
                        />
                        {showErrors &&
                          validationResult.fieldErrors.installmentAmountRials && (
                            <p className="text-[11px] text-[var(--p-error-text)] mt-1">
                              {validationResult.fieldErrors.installmentAmountRials}
                            </p>
                          )}
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-[var(--p-text)] mb-1">
                          تعداد اقساط *
                        </label>
                        <FormattedNumberInput
                          value={installmentCountInput}
                          onChange={setInstallmentCountInput}
                          className="w-full rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] px-3 py-2 text-xs font-mono-num text-left text-[var(--p-text)] min-h-[38px] focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]/40 focus:border-[var(--p-primary)]"
                        />
                        {showErrors &&
                          validationResult.fieldErrors.installmentCount && (
                            <p className="text-[11px] text-[var(--p-error-text)] mt-1">
                              {validationResult.fieldErrors.installmentCount}
                            </p>
                          )}
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-[var(--p-text)] mb-1">
                          تاریخ شروع اقساط *
                        </label>
                        <JalaliDatePicker
                          value={installmentStartDate}
                          onChange={setInstallmentStartDate}
                          placeholder="انتخاب تاریخ..."
                          ariaLabel="تاریخ شروع اقساط"
                        />
                        {showErrors &&
                          validationResult.fieldErrors.installmentStartDate && (
                            <p className="text-[11px] text-[var(--p-error-text)] mt-1">
                              {validationResult.fieldErrors.installmentStartDate}
                            </p>
                          )}
                      </div>
                    </div>
                  )}

                  {selectedType === 'penalty_forgiveness_191' && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-bold text-[var(--p-text)] mb-1">
                          مبلغ جریمه بخشوده‌شده (ریال) *
                        </label>
                        <FormattedNumberInput
                          value={forgivenPenaltyInput}
                          onChange={setForgivenPenaltyInput}
                          className="w-full rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] px-3 py-2 text-xs font-mono-num text-left text-[var(--p-text)] min-h-[38px] focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]/40 focus:border-[var(--p-primary)]"
                        />
                        {showErrors &&
                          validationResult.fieldErrors.forgivenPenaltyRials && (
                            <p className="text-[11px] text-[var(--p-error-text)] mt-1">
                              {validationResult.fieldErrors.forgivenPenaltyRials}
                            </p>
                          )}
                      </div>
                      <div className="flex items-end pb-2 text-[11px] text-[var(--p-text-muted)] tabular-nums">
                        بدهی مؤثر فعلی پرونده:{' '}
                        <strong className="mr-1 text-[var(--p-text)]">
                          {formatRials(derived.effectiveDebtRials)}
                        </strong>
                      </div>
                    </div>
                  )}

                  {selectedType === 'executive_verdict_216' && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-bold text-[var(--p-text)] mb-1">
                          تاریخ ابلاغ رأی ماده ۲۱۶ (اختیاری)
                        </label>
                        <JalaliDatePicker
                          value={notificationDate}
                          onChange={setNotificationDate}
                          placeholder="انتخاب تاریخ..."
                          ariaLabel="تاریخ ابلاغ رأی ماده ۲۱۶"
                        />
                      </div>
                      {executiveObjectionOutcome === 'cancel_adjust' && (
                        <div>
                          <label className="block text-xs font-bold text-[var(--p-text)] mb-1">
                            مبلغ بدهی تعدیل‌شده (ریال — اختیاری)
                          </label>
                          <FormattedNumberInput
                            value={executiveAdjustedAmountInput}
                            onChange={setExecutiveAdjustedAmountInput}
                            className="w-full rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] px-3 py-2 text-xs font-mono-num text-left text-[var(--p-text)] min-h-[38px] focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]/40 focus:border-[var(--p-primary)]"
                          />
                        </div>
                      )}
                    </div>
                  )}

                  {/* Financial Fields (2 primary upfront + compact toggle for deductions) */}
                  {usesFiguresEditor &&
                    formConfig &&
                    !isWithholdingFinalSheet &&
                    !isSalaryFinalSheet &&
                    !isArticle169FinalSheet &&
                    !isPerformanceFinalSheet && (
                    <div className="space-y-2.5">
                      <div
                        className={`grid grid-cols-1 gap-3 ${
                          primaryFormFields.length >= 3
                            ? 'sm:grid-cols-3'
                            : 'sm:grid-cols-2'
                        }`}
                      >
                        {primaryFormFields.map((field) => (
                          <div key={field.key}>
                            <label className="block text-xs font-bold text-[var(--p-text)] mb-1">
                              {field.label}
                              {field.required ? ' *' : ''}
                            </label>
                            <FormattedNumberInput
                              value={figuresInputs[field.key]}
                              onChange={(val) =>
                                handleFigureChange(field.key, val)
                              }
                              className="w-full rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] px-3 py-2 text-xs font-mono-num text-left text-[var(--p-text)] min-h-[38px] focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]/40 focus:border-[var(--p-primary)]"
                            />
                          </div>
                        ))}
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                        <span className="font-bold text-[var(--p-primary-text)] tabular-nums">
                          بدهی جدید محاسبه‌شده:{' '}
                          {formatRials(
                            effectiveEventFigures?.taxDebtRials ?? 0,
                          )}
                        </span>
                        {secondaryFormFields.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setShowAllFinancialFields((v) => !v)}
                            className="inline-flex items-center gap-1 font-semibold text-[var(--p-text-muted)] hover:text-[var(--p-primary-text)]"
                          >
                            {showAllFinancialFields ? (
                              <ChevronUp className="w-3.5 h-3.5" />
                            ) : (
                              <ChevronDown className="w-3.5 h-3.5" />
                            )}
                            <span>
                              {showAllFinancialFields
                                ? 'بستن سایر کسورات و جرائم'
                                : `سایر جرائم، پرداختی و کسورات (${toPersianDigits(secondaryFormFields.length)})`}
                            </span>
                          </button>
                        )}
                      </div>

                      {taxCase.taxType === 'مالیات بر عملکرد' &&
                        (taxCase.penaltyBreakdown ||
                          taxCase.article192HasConcealment) && (
                          <p className="text-[11px] leading-relaxed text-[var(--p-text-muted)]">
                            با تغییر «مالیات متعلق»، سایر جرایم (مواد ۱۹۲، ۱۹۳ و ۲۷۲) به‌صورت خودکار بر مبنای مالیات تعدیل‌شده بازمحاسبه می‌شود.
                          </p>
                        )}

                      {autoLatePenalty?.configured && (
                        <p className="text-[11px] font-semibold text-[var(--p-error-text)] tabular-nums">
                          جریمه دیرکرد پرداخت (ماده ۱۹۰) تا تاریخ{' '}
                          {toPersianDigits(autoLatePenalty.asOfDate)}:{' '}
                          {formatRials(autoLatePenalty.totalPenaltyRials)}
                          {autoLatePenaltyToday?.configured && (
                            <span className="mr-2 font-medium text-[var(--p-text-muted)]">
                              (برآورد تا امروز{' '}
                              {toPersianDigits(autoLatePenaltyToday.asOfDate)}:{' '}
                              {formatRials(
                                autoLatePenaltyToday.totalPenaltyRials,
                              )}
                              )
                            </span>
                          )}
                        </p>
                      )}

                      {showAllFinancialFields &&
                        secondaryFormFields.length > 0 && (
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
                            {secondaryFormFields.map((field) => (
                              <div key={field.key}>
                                <label className="block text-[10px] font-bold text-[var(--p-text-muted)] mb-1 truncate">
                                  {field.label}
                                </label>
                                <FormattedNumberInput
                                  value={figuresInputs[field.key]}
                                  onChange={(val) =>
                                    handleFigureChange(field.key, val)
                                  }
                                  className="w-full rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] px-2.5 py-1.5 text-xs font-mono-num text-left text-[var(--p-text)] min-h-[34px] focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]/40 focus:border-[var(--p-primary)]"
                                />
                              </div>
                            ))}
                          </div>
                        )}
                    </div>
                  )}

                  {/* Final Sheet Required Fields */}
                  {selectedType === 'final_sheet_issued' && (
                    <div className="space-y-2.5">
                      {isPerformanceFinalSheet ? (
                        <PerformanceFinalSheetForm
                          value={performanceFinalInputs}
                          onChange={setPerformanceFinalInputs}
                          topFields={
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-start">
                              <div>
                                <label className="block text-[11px] font-semibold leading-4 text-[var(--p-text-muted)] mb-0.5">
                                  شمارهٔ برگ قطعی *
                                </label>
                                <input
                                  type="text"
                                  dir="ltr"
                                  value={documentNumber}
                                  onChange={(e) =>
                                    setDocumentNumber(e.target.value)
                                  }
                                  placeholder="1403-99012"
                                  className="w-full h-8 rounded-lg border border-[var(--p-border)] bg-[var(--p-surface-low)] px-2 text-xs font-mono-num text-left text-[var(--p-text)] focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]/40 focus:border-[var(--p-primary)]"
                                />
                                {showErrors &&
                                  validationResult.fieldErrors
                                    .documentNumber && (
                                    <p className="mt-1 text-[11px] text-[var(--p-error-text)]">
                                      {
                                        validationResult.fieldErrors
                                          .documentNumber
                                      }
                                    </p>
                                  )}
                              </div>
                              <div>
                                <label className="block text-[11px] font-semibold leading-4 text-[var(--p-text-muted)] mb-0.5">
                                  تاریخ صدور *
                                </label>
                                <JalaliDatePicker
                                  compact
                                  value={issueDate}
                                  onChange={setIssueDate}
                                  ariaLabel="تاریخ صدور برگ قطعی"
                                />
                                {showErrors &&
                                  validationResult.fieldErrors.issueDate && (
                                    <p className="mt-1 text-[11px] text-[var(--p-error-text)]">
                                      {validationResult.fieldErrors.issueDate}
                                    </p>
                                  )}
                              </div>
                              <div>
                                <label className="block text-[11px] font-semibold leading-4 text-[var(--p-text-muted)] mb-0.5">
                                  تاریخ ابلاغ *
                                </label>
                                <JalaliDatePicker
                                  compact
                                  value={notificationDate}
                                  onChange={setNotificationDate}
                                  ariaLabel="تاریخ ابلاغ برگ قطعی"
                                />
                                {showErrors &&
                                  validationResult.fieldErrors
                                    .notificationDate && (
                                    <p className="mt-1 text-[11px] text-[var(--p-error-text)]">
                                      {
                                        validationResult.fieldErrors
                                          .notificationDate
                                      }
                                    </p>
                                  )}
                              </div>
                            </div>
                          }
                        />
                      ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <div>
                            <label className="block text-xs font-bold text-[var(--p-text)] mb-1">
                              شمارهٔ برگ قطعی *
                            </label>
                            <input
                              type="text"
                              dir="ltr"
                              value={documentNumber}
                              onChange={(e) => setDocumentNumber(e.target.value)}
                              placeholder="1403-99012"
                              className="w-full rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] px-3 py-2 text-xs font-mono-num text-left text-[var(--p-text)] min-h-[38px] focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]/40 focus:border-[var(--p-primary)]"
                            />
                            {showErrors &&
                              validationResult.fieldErrors.documentNumber && (
                                <p className="mt-1 text-[11px] text-[var(--p-error-text)]">
                                  {validationResult.fieldErrors.documentNumber}
                                </p>
                              )}
                          </div>
                          <div>
                            <label className="block text-xs font-bold text-[var(--p-text)] mb-1">
                              تاریخ صدور *
                            </label>
                            <JalaliDatePicker
                              compact
                              value={issueDate}
                              onChange={setIssueDate}
                              ariaLabel="تاریخ صدور برگ قطعی"
                            />
                            {showErrors &&
                              validationResult.fieldErrors.issueDate && (
                                <p className="mt-1 text-[11px] text-[var(--p-error-text)]">
                                  {validationResult.fieldErrors.issueDate}
                                </p>
                              )}
                          </div>
                          <div>
                            <label className="block text-xs font-bold text-[var(--p-text)] mb-1">
                              تاریخ ابلاغ *
                            </label>
                            <JalaliDatePicker
                              compact
                              value={notificationDate}
                              onChange={setNotificationDate}
                              ariaLabel="تاریخ ابلاغ برگ قطعی"
                            />
                            {showErrors &&
                              validationResult.fieldErrors.notificationDate && (
                                <p className="mt-1 text-[11px] text-[var(--p-error-text)]">
                                  {
                                    validationResult.fieldErrors
                                      .notificationDate
                                  }
                                </p>
                              )}
                          </div>
                        </div>
                      )}

                      {isWithholdingFinalSheet &&
                        renderWithholdingFinalSheetTable()}

                      {isSalaryFinalSheet && renderSalaryFinalSheetTable()}

                      {isArticle169FinalSheet &&
                        renderArticle169FinalSheetTable()}

                      {!isWithholdingFinalSheet &&
                        !isSalaryFinalSheet &&
                        !isArticle169FinalSheet &&
                        !isPerformanceFinalSheet && (
                        <>
                      <div>
                        <label className="block text-xs font-bold text-[var(--p-text)] mb-1">
                          جرایم مندرج در برگ قطعی (ریال)
                        </label>
                        <FormattedNumberInput
                          value={finalSheetPenaltiesRials}
                          onChange={setFinalSheetPenaltiesRials}
                          placeholder="0"
                          className="w-full rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] px-3 py-2 text-xs font-mono-num text-left text-[var(--p-text)] min-h-[38px] focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]/40 focus:border-[var(--p-primary)]"
                        />
                        <p className="mt-1 text-[10px] text-[var(--p-text-muted)]">
                          جرایمی که سازمان امور مالیاتی در برگ قطعی درج کرده است (برای مقایسه با محاسبات).
                        </p>
                      </div>

                      <div className="space-y-1.5">
                        <p className="text-[11px] font-bold text-[var(--p-text)]">
                          جرایم به تفکیک (اختیاری)
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                          {[
                            {label: 'ماده ۱۹۰ (دیرکرد)', val: fsArt190, set: setFsArt190},
                            {label: 'ماده ۱۹۲', val: fsArt192, set: setFsArt192},
                            {label: 'ماده ۱۹۳ (ترازنامه)', val: fsArt193Bal, set: setFsArt193Bal},
                            {label: 'ماده ۱۹۳ (دفاتر)', val: fsArt193Books, set: setFsArt193Books},
                            {label: 'ماده ۲۷۲', val: fsArt272, set: setFsArt272},
                          ].map((f) => (
                            <div key={f.label}>
                              <label className="block text-[10px] font-bold text-[var(--p-text-muted)] mb-1">
                                {f.label}
                              </label>
                              <FormattedNumberInput
                                value={f.val}
                                onChange={f.set}
                                placeholder="0"
                                className="w-full rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] px-2.5 py-1.5 text-xs font-mono-num text-left text-[var(--p-text)] min-h-[34px] focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]/40 focus:border-[var(--p-primary)]"
                              />
                            </div>
                          ))}
                        </div>
                      </div>
                        </>
                      )}

                      {finalSheetSupremePreview && (
                        <div className="rounded-xl border border-[var(--p-warning)]/35 bg-[var(--p-warning-bg)] px-3 py-2 text-[11px] flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap gap-x-4 gap-y-1 font-mono-num text-[var(--p-text)]">
                            <span>
                              مهلت شورا ({toPersianDigits(DEADLINE_CONFIG.supremeCouncil.deadlineMonths)} ماه):{' '}
                              <strong>
                                {finalSheetSupremePreview.deadlineDate
                                  ? toPersianDigits(
                                      finalSheetSupremePreview.deadlineDate,
                                    )
                                  : '—'}
                              </strong>
                            </span>
                            <span>
                              یادآور ({toPersianDigits(DEADLINE_CONFIG.supremeCouncil.reminderMonths)} ماه):{' '}
                              <strong>
                                {finalSheetSupremePreview.reminderDate
                                  ? toPersianDigits(
                                      finalSheetSupremePreview.reminderDate,
                                    )
                                  : '—'}
                              </strong>
                            </span>
                          </div>
                          <span className="font-bold text-[var(--p-warning-text)]">
                            * {STAGE_LEGAL_NOTES.supremeDeadlineAccountantCheck}
                          </span>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Board Invite / Hearing Session Required Fields */}
                  {selectedType === 'board_invite' &&
                    (() => {
                      const isHearingLabel =
                        Boolean(
                          derived.isPostExpertHearingPending ||
                            derived.isCurrentBoardSessionHearing,
                        ) ||
                        Boolean(
                          isEditingPastEvent &&
                            editingEvent &&
                            getCaseEventDisplayTitle(
                              editingEvent,
                              tipActiveEvents.slice(0, clampedCursor),
                            ).includes('جلسه استماع'),
                        );
                      return (
                        <div className="space-y-3">
                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                            <div>
                              <label className="block text-xs font-bold text-[var(--p-text)] mb-1">
                                {isHearingLabel
                                  ? 'تاریخ ابلاغ جلسه استماع *'
                                  : 'تاریخ ابلاغ دعوت‌نامه *'}
                              </label>
                              <JalaliDatePicker
                                compact
                                value={notificationDate}
                                onChange={setNotificationDate}
                                ariaLabel={
                                  isHearingLabel
                                    ? 'تاریخ ابلاغ جلسه استماع'
                                    : 'تاریخ ابلاغ دعوت‌نامه'
                                }
                              />
                              {showErrors &&
                                validationResult.fieldErrors.notificationDate && (
                                  <p className="mt-1 text-[11px] text-[var(--p-error-text)]">
                                    {
                                      validationResult.fieldErrors
                                        .notificationDate
                                    }
                                  </p>
                                )}
                            </div>
                            <div>
                              <label className="block text-xs font-bold text-[var(--p-text)] mb-1">
                                {isHearingLabel
                                  ? 'تاریخ جلسه استماع *'
                                  : 'تاریخ جلسهٔ هیأت *'}
                              </label>
                              <JalaliDatePicker
                                compact
                                value={hearingDate}
                                onChange={setHearingDate}
                                ariaLabel={
                                  isHearingLabel
                                    ? 'تاریخ جلسه استماع'
                                    : 'تاریخ جلسه هیأت'
                                }
                              />
                              {showErrors &&
                                validationResult.fieldErrors.hearingDate && (
                                  <p className="mt-1 text-[11px] text-[var(--p-error-text)]">
                                    {validationResult.fieldErrors.hearingDate}
                                  </p>
                                )}
                            </div>
                            <div>
                              <label className="block text-xs font-bold text-[var(--p-text)] mb-1">
                                {isHearingLabel
                                  ? 'ساعت جلسه استماع *'
                                  : 'ساعت جلسهٔ هیأت *'}
                              </label>
                              <input
                                type="text"
                                dir="ltr"
                                value={hearingTime}
                                onChange={(e) => setHearingTime(e.target.value)}
                                placeholder="10:30"
                                className="w-full rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] px-3 py-2 text-xs font-mono-num text-left text-[var(--p-text)] min-h-[38px] focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]/40 focus:border-[var(--p-primary)]"
                              />
                              {showErrors &&
                                validationResult.fieldErrors.hearingTime && (
                                  <p className="mt-1 text-[11px] text-[var(--p-error-text)]">
                                    {validationResult.fieldErrors.hearingTime}
                                  </p>
                                )}
                            </div>
                            <div>
                              <label className="block text-xs font-bold text-[var(--p-text)] mb-1">
                                {isHearingLabel
                                  ? 'مکان جلسه استماع (اختیاری)'
                                  : 'مکان جلسهٔ هیأت (اختیاری)'}
                              </label>
                              <input
                                type="text"
                                value={hearingLocation}
                                onChange={(e) =>
                                  setHearingLocation(e.target.value)
                                }
                                placeholder="مثلاً اداره کل مالیات، شعبه ۳"
                                className="w-full rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] px-3 py-2 text-xs text-[var(--p-text)] min-h-[38px] focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]/40 focus:border-[var(--p-primary)]"
                              />
                              {showErrors &&
                                validationResult.fieldErrors.hearingLocation && (
                                  <p className="mt-1 text-[11px] text-[var(--p-error-text)]">
                                    {validationResult.fieldErrors.hearingLocation}
                                  </p>
                                )}
                            </div>
                          </div>

                          {reinviteReasonKind === 'taxpayer_request' && (
                            <div className="rounded-xl border border-[var(--p-warning)]/40 bg-[var(--p-warning-bg)] px-3.5 py-2.5 space-y-1">
                              <label className="flex items-center gap-2 text-xs font-bold text-[var(--p-warning-text)] cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={taxAdministrationApproved}
                                  onChange={(e) =>
                                    setTaxAdministrationApproved(e.target.checked)
                                  }
                                  className="rounded border-[var(--p-warning)]/50 accent-[var(--p-warning)]"
                                />
                                <span>
                                  موافقت سازمان امور مالیاتی با درخواست تجدید جلسه مودی اخذ شده است *
                                </span>
                              </label>
                              {showErrors &&
                                validationResult.fieldErrors
                                  .taxAdministrationApproved && (
                                  <p className="text-[11px] text-[var(--p-error-text)]">
                                    {
                                      validationResult.fieldErrors
                                        .taxAdministrationApproved
                                    }
                                  </p>
                                )}
                            </div>
                          )}
                        </div>
                      );
                    })()}

                  {/* Expert Order Required Fields */}
                  {(selectedType === 'art238_expert_order' ||
                    selectedType === 'board_expert_order' ||
                    selectedType === 'divan_official_expert') && (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-xs font-bold text-[var(--p-text)] mb-1">
                          {selectedType === 'divan_official_expert'
                            ? 'نام کارشناس رسمی دادگستری (اختیاری)'
                            : 'نام کارشناس / مجری قرار (اختیاری)'}
                        </label>
                        <input
                          type="text"
                          value={expertName}
                          onChange={(e) => setExpertName(e.target.value)}
                          className="w-full rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] px-3 py-2 text-xs text-[var(--p-text)] min-h-[38px] focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]/40 focus:border-[var(--p-primary)]"
                        />
                        {showErrors && validationResult.fieldErrors.expertName && (
                          <p className="mt-1 text-[11px] text-[var(--p-error-text)]">
                            {validationResult.fieldErrors.expertName}
                          </p>
                        )}
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-[var(--p-text)] mb-1">
                          تاریخ اجرا / بررسی (اختیاری)
                        </label>
                        <JalaliDatePicker
                          compact
                          value={expertExecutionDate}
                          onChange={setExpertExecutionDate}
                          ariaLabel="تاریخ اجرای قرار"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-[var(--p-text)] mb-1">
                          خلاصهٔ نتیجهٔ کارشناسی (اختیاری)
                        </label>
                        <input
                          type="text"
                          value={expertResult}
                          onChange={(e) => setExpertResult(e.target.value)}
                          className="w-full rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] px-3 py-2 text-xs text-[var(--p-text)] min-h-[38px] focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]/40 focus:border-[var(--p-primary)]"
                        />
                      </div>
                    </div>
                  )}

                  {/* Required Document Number (Supreme Complaint / Executive / Art 216) */}
                  {requiresDocumentNumber &&
                    selectedType !== 'final_sheet_issued' &&
                    selectedType !== 'board_verdict' &&
                    selectedType !== 'amended_assessment_issued' && (
                      <div>
                        <label className="block text-xs font-bold text-[var(--p-text)] mb-1">
                          {selectedType === 'executive_order_issued'
                            ? 'شمارهٔ برگ اجرایی *'
                            : selectedType === 'objection_216_executive'
                              ? 'شمارهٔ ثبت اعتراض ماده ۲۱۶ *'
                              : selectedType === 'executive_verdict_216'
                                ? 'شمارهٔ رأی هیأت ماده ۲۱۶ *'
                                : 'شماره ثبت شکایت شورای عالی *'}
                        </label>
                        <input
                          type="text"
                          dir="ltr"
                          value={documentNumber}
                          onChange={(e) => setDocumentNumber(e.target.value)}
                          className="w-full rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] px-3 py-2 text-xs font-mono-num text-left text-[var(--p-text)] min-h-[38px] focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]/40 focus:border-[var(--p-primary)]"
                        />
                        {showErrors &&
                          validationResult.fieldErrors.documentNumber && (
                            <p className="mt-1 text-[11px] text-[var(--p-error-text)]">
                              {validationResult.fieldErrors.documentNumber}
                            </p>
                          )}
                      </div>
                    )}

                  {/* Amended Assessment Document Number */}
                  {selectedType === 'amended_assessment_issued' && (
                    <div>
                      <label className="block text-xs font-bold text-[var(--p-text)] mb-1">
                        شمارهٔ برگ تشخیص جدید *
                      </label>
                      <input
                        type="text"
                        dir="ltr"
                        value={documentNumber}
                        onChange={(e) => setDocumentNumber(e.target.value)}
                        placeholder="مثلاً 1403-9201"
                        className="w-full rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] px-3 py-2 text-xs font-mono-num text-left text-[var(--p-text)] min-h-[38px] focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]/40 focus:border-[var(--p-primary)]"
                      />
                      {showErrors &&
                        validationResult.fieldErrors.documentNumber && (
                          <p className="mt-1 text-[11px] text-[var(--p-error-text)]">
                            {validationResult.fieldErrors.documentNumber}
                          </p>
                        )}
                    </div>
                  )}

                  {/* Amended Assessment Dates */}
                  {selectedType === 'amended_assessment_issued' && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-bold text-[var(--p-text)] mb-1">
                          تاریخ صدور برگ تشخیص جدید *
                        </label>
                        <JalaliDatePicker
                          compact
                          value={issueDate}
                          onChange={setIssueDate}
                          ariaLabel="تاریخ صدور برگ تشخیص جدید"
                        />
                        {showErrors &&
                          validationResult.fieldErrors.issueDate && (
                            <p className="mt-1 text-[11px] text-[var(--p-error-text)]">
                              {validationResult.fieldErrors.issueDate}
                            </p>
                          )}
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-[var(--p-text)] mb-1">
                          تاریخ ابلاغ برگ تشخیص جدید *
                        </label>
                        <JalaliDatePicker
                          compact
                          value={notificationDate}
                          onChange={setNotificationDate}
                          ariaLabel="تاریخ ابلاغ برگ تشخیص جدید"
                        />
                        {showErrors &&
                          validationResult.fieldErrors.notificationDate && (
                            <p className="mt-1 text-[11px] text-[var(--p-error-text)]">
                              {validationResult.fieldErrors.notificationDate}
                            </p>
                          )}
                      </div>
                    </div>
                  )}

                  {/* Date Field */}
                  {selectedType !== 'board_invite' &&
                    selectedType !== 'final_sheet_issued' &&
                    selectedType !== 'amended_assessment_issued' && (
                      <div
                        className={
                          isBoardVerdictAdjust
                            ? 'grid grid-cols-1 sm:grid-cols-3 gap-3'
                            : selectedType === 'board_verdict'
                              ? 'grid grid-cols-1 sm:grid-cols-2 gap-3'
                              : ''
                        }
                      >
                        {isBoardVerdictAdjust && (
                          <div>
                            <label className="block text-xs font-bold text-[var(--p-text)] mb-1">
                              شماره رای *
                            </label>
                            <input
                              type="text"
                              dir="ltr"
                              value={documentNumber}
                              onChange={(e) => setDocumentNumber(e.target.value)}
                              placeholder="مثلاً 1403-9201"
                              className="w-full rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] px-3 py-2 text-xs font-mono-num text-left text-[var(--p-text)] min-h-[38px] focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]/40 focus:border-[var(--p-primary)]"
                            />
                            {showErrors &&
                              validationResult.fieldErrors.documentNumber && (
                                <p className="mt-1 text-[11px] text-[var(--p-error-text)]">
                                  {validationResult.fieldErrors.documentNumber}
                                </p>
                              )}
                          </div>
                        )}
                        <div>
                          <label className="block text-xs font-bold text-[var(--p-text)] mb-1">
                            {selectedType === 'art238_expert_order' ||
                            selectedType === 'board_expert_order'
                              ? 'تاریخ قرار کارشناسی (اختیاری)'
                              : selectedType === 'divan_official_expert'
                                ? 'تاریخ ارجاع به کارشناس رسمی (اختیاری)'
                                : selectedType === 'board_verdict'
                                  ? 'تاریخ صدور رأی *'
                                  : 'تاریخ'}
                          </label>
                          <JalaliDatePicker
                            compact
                            value={eventDate}
                            onChange={setEventDate}
                            ariaLabel="تاریخ"
                          />
                          {showErrors && validationResult.fieldErrors.eventDate && (
                            <p className="mt-1 text-[11px] text-[var(--p-error-text)]">
                              {validationResult.fieldErrors.eventDate}
                            </p>
                          )}
                        </div>

                        {selectedType === 'board_verdict' && (
                          <div>
                            <label className="block text-xs font-bold text-[var(--p-text)] mb-1">
                              تاریخ ابلاغ رأی *
                            </label>
                            <JalaliDatePicker
                              compact
                              value={notificationDate}
                              onChange={setNotificationDate}
                              ariaLabel="تاریخ ابلاغ رأی"
                            />
                            {showErrors &&
                              validationResult.fieldErrors.notificationDate && (
                                <p className="mt-1 text-[11px] text-[var(--p-error-text)]">
                                  {validationResult.fieldErrors.notificationDate}
                                </p>
                              )}
                          </div>
                        )}
                      </div>
                    )}



                  {/* Auto-Paired Follow-up Board Re-Invite Section when inserting board_expert_order before board_verdict */}
                  {requiresPairedBoardReinvite && (
                    <div className="rounded-2xl border border-[var(--p-tertiary)]/35 bg-[var(--p-tertiary-bg)] p-3.5 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-xs font-extrabold text-[var(--p-tertiary-text)]">
                          جلسه استماع {BOARD_LEVEL_LABELS[derived.boardLevel ?? 'primary']} پس از اجرای قرار کارشناسی (برای حفظ اعتبار رأی بعدی)
                        </p>
                        <span className="text-[11px] text-[var(--p-tertiary-text)]/85">
                          با ثبت هم‌زمان، رأی هیأت و مراحل بعدی دست‌نخورده باقی می‌مانند
                        </span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
                        <div>
                          <label className="block text-[11px] font-bold text-[var(--p-text)] mb-1">
                            تاریخ ابلاغ جلسه استماع *
                          </label>
                          <JalaliDatePicker
                            compact
                            value={reinviteNotificationDate}
                            onChange={setReinviteNotificationDate}
                            ariaLabel="تاریخ ابلاغ جلسه استماع"
                          />
                          {showErrors &&
                            reinviteValidation?.fieldErrors.notificationDate && (
                              <p className="mt-1 text-[10px] text-[var(--p-error-text)]">
                                {reinviteValidation.fieldErrors.notificationDate}
                              </p>
                            )}
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold text-[var(--p-text)] mb-1">
                            تاریخ جلسه استماع *
                          </label>
                          <JalaliDatePicker
                            compact
                            value={reinviteHearingDate}
                            onChange={setReinviteHearingDate}
                            ariaLabel="تاریخ جلسه استماع"
                          />
                          {showErrors &&
                            reinviteValidation?.fieldErrors.hearingDate && (
                              <p className="mt-1 text-[10px] text-[var(--p-error-text)]">
                                {reinviteValidation.fieldErrors.hearingDate}
                              </p>
                            )}
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold text-[var(--p-text)] mb-1">
                            ساعت جلسه استماع *
                          </label>
                          <input
                            type="text"
                            dir="ltr"
                            value={reinviteHearingTime}
                            onChange={(e) => setReinviteHearingTime(e.target.value)}
                            placeholder="10:30"
                            className="w-full rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-card)] px-2.5 py-1.5 text-xs font-mono-num text-left text-[var(--p-text)] min-h-[36px] focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]/40 focus:border-[var(--p-primary)]"
                          />
                          {showErrors &&
                            reinviteValidation?.fieldErrors.hearingTime && (
                              <p className="mt-1 text-[10px] text-[var(--p-error-text)]">
                                {reinviteValidation.fieldErrors.hearingTime}
                              </p>
                            )}
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold text-[var(--p-text)] mb-1">
                            مکان جلسه استماع *
                          </label>
                          <input
                            type="text"
                            value={reinviteHearingLocation}
                            onChange={(e) => setReinviteHearingLocation(e.target.value)}
                            placeholder="شعبه رسیدگی هیأت"
                            className="w-full rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-card)] px-2.5 py-1.5 text-xs text-[var(--p-text)] min-h-[36px] focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]/40 focus:border-[var(--p-primary)]"
                          />
                          {showErrors &&
                            reinviteValidation?.fieldErrors.hearingLocation && (
                              <p className="mt-1 text-[10px] text-[var(--p-error-text)]">
                                {reinviteValidation.fieldErrors.hearingLocation}
                              </p>
                            )}
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold text-[var(--p-text)] mb-1">
                            شماره دعوت‌نامه (اختیاری)
                          </label>
                          <input
                            type="text"
                            dir="ltr"
                            value={reinviteDocumentNumber}
                            onChange={(e) => setReinviteDocumentNumber(e.target.value)}
                            placeholder="شماره دعوت"
                            className="w-full rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-card)] px-2.5 py-1.5 text-xs font-mono-num text-left text-[var(--p-text)] min-h-[36px] focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]/40 focus:border-[var(--p-primary)]"
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Always-Visible Optional Meta: Letter Number, Description, Attachment */}
                  <div className="space-y-1.5">
                    <p className="text-[11px] font-bold text-[var(--p-text-muted)]">
                      {isBoardVerdictAdjust
                        ? 'ضمیمه رأی (اختیاری)'
                        : 'شماره نامه، توضیح یا پیوست سند (اختیاری)'}
                    </p>
                    <div
                      className={`grid grid-cols-1 ${
                        isBoardVerdictAdjust ? '' : 'sm:grid-cols-3'
                      } gap-2.5 rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] p-2.5`}
                    >
                      {!requiresDocumentNumber && (
                        <input
                          type="text"
                          dir="ltr"
                          value={documentNumber}
                          onChange={(e) => setDocumentNumber(e.target.value)}
                          placeholder="شماره نامه / دادنامه"
                          className="w-full rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-card)] px-2.5 py-1.5 text-xs font-mono-num text-left text-[var(--p-text)] min-h-[36px] focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]/40 focus:border-[var(--p-primary)]"
                        />
                      )}
                      {!isBoardVerdictAdjust && (
                        <input
                          type="text"
                          value={description}
                          onChange={(e) => setDescription(e.target.value)}
                          placeholder="توضیح کوتاه (اختیاری)..."
                          className="w-full rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-card)] px-2.5 py-1.5 text-xs text-[var(--p-text)] min-h-[36px] focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]/40 focus:border-[var(--p-primary)]"
                        />
                      )}
                      <div className="flex items-center gap-1.5 min-w-0">
                        <label className="flex-1 min-w-0 flex items-center justify-between gap-2 rounded-xl border border-dashed border-[var(--p-border)] bg-[var(--p-surface-card)] px-2.5 py-1.5 text-xs text-[var(--p-text-muted)] cursor-pointer hover:border-[var(--p-primary)] min-h-[36px] transition-colors">
                          <span className="inline-flex items-center gap-1.5 truncate">
                            {selectedFile ? (
                              <>
                                <Paperclip className="w-3.5 h-3.5 text-[var(--p-primary-text)] shrink-0" />
                                <span className="truncate font-semibold text-[var(--p-text)]">
                                  {selectedFile.name}
                                </span>
                              </>
                            ) : existingAttachment ? (
                              <>
                                <Paperclip className="w-3.5 h-3.5 text-[var(--p-tertiary-text)] shrink-0" />
                                <span className="truncate font-semibold text-[var(--p-text)]">
                                  {existingAttachment.fileName}
                                </span>
                              </>
                            ) : (
                              <>
                                <Upload className="w-3.5 h-3.5 shrink-0" />
                                <span className="truncate">انتخاب فایل پیوست...</span>
                              </>
                            )}
                          </span>
                          <input
                            type="file"
                            accept=".pdf,image/*"
                            onChange={handleFileChange}
                            className="hidden"
                          />
                        </label>
                        {!selectedFile && existingAttachment && onPreviewAttachment && (
                          <button
                            type="button"
                            onClick={() => onPreviewAttachment(existingAttachment)}
                            title="مشاهده پیوست فعلی"
                            className="shrink-0 h-9 px-2 rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-card)] text-[var(--p-primary-text)] hover:bg-[var(--p-surface-container)]"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {(selectedFile || existingAttachment) && (
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedFile(null);
                              setExistingAttachment(null);
                            }}
                            title="حذف پیوست"
                            className="shrink-0 h-9 px-2 rounded-xl border border-[var(--p-error)]/30 bg-[var(--p-surface-card)] text-[var(--p-error-text)] hover:bg-[var(--p-error-bg)]"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setObjectionEditorDraft(objectionText);
                        setObjectionEditorHadSavedText(
                          objectionText.trim().length > 0,
                        );
                        setIsObjectionEditorOpen(true);
                      }}
                      className="w-full rounded-xl border border-[var(--p-primary)]/35 bg-[var(--p-surface-container)] hover:border-[var(--p-primary)] px-3 py-2 flex items-center justify-between gap-2 text-right transition-colors"
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <FileText className="w-4 h-4 text-[var(--p-primary-text)] shrink-0" />
                        <span className="text-xs font-bold text-[var(--p-primary-text)] leading-snug">
                          متن اعتراض (میتوانید لایحه یا متن اعتراض را در اینجا
                          ذخیره کنید)
                        </span>
                      </span>
                      <span className="shrink-0 rounded-md bg-[var(--p-surface-card)] border border-[var(--p-border)] px-2 py-0.5 text-[10px] font-semibold text-[var(--p-text-muted)]">
                        {objectionText.trim().length > 0
                          ? 'ویرایش متن'
                          : 'ثبت متن'}
                      </span>
                    </button>
                  </div>

                  {/* Dynamic Outcome Prediction Banner */}
                  {activePreviewText && (
                    <div className="rounded-xl bg-[var(--p-warning-bg)] border border-[var(--p-warning)]/35 px-3.5 py-2.5 text-xs font-medium text-[var(--p-warning-text)]">
                      {activePreviewText}
                    </div>
                  )}

                  {submitError && (
                    <div className="rounded-xl border border-[var(--p-error)]/35 bg-[var(--p-error-bg)] px-3 py-2 text-xs font-bold text-[var(--p-error-text)] flex flex-wrap items-center justify-between gap-2">
                      <span>{submitError}</span>
                      {pendingBranchVoidCount > 0 &&
                        (isEditingPastEvent || isInsertBeforeMode) && (
                          <button
                            type="button"
                            onClick={() => saveCurrentStep(true)}
                            disabled={isSubmitting}
                            className="rounded-lg bg-[var(--p-error)] hover:opacity-90 text-white px-3 py-1 text-[11px] font-bold shrink-0"
                          >
                            تأیید و اصلاح مراحل بعدی
                          </button>
                        )}
                    </div>
                  )}

                  {saveSuccessMsg && (
                    <div className="rounded-xl border border-[var(--p-tertiary)]/35 bg-[var(--p-tertiary-bg)] px-3 py-2 text-xs font-bold text-[var(--p-tertiary-text)] flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>{saveSuccessMsg}</span>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
          </div>
        </div>

        {/* Full-Width Compact Footer */}
        <footer className="shrink-0 bg-[var(--p-surface-card)] border-t border-[var(--p-border)] px-4 sm:px-8 py-3 flex flex-wrap items-center justify-between gap-3">
          {(derived.stageId === 'closed' || derived.stageId === 'awaiting_amended_assessment') && derived.allowedActions.length === 0 ? (
            <div className="w-full flex items-center justify-between gap-2">
              {tipActiveEvents.length > 0 ? (
                <button
                  type="button"
                  onClick={() => goToCursor(tipActiveEvents.length - 1)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--p-primary)] hover:bg-[var(--p-primary-hover)] text-[var(--p-on-primary)] px-5 py-2 text-xs sm:text-sm font-bold transition-colors"
                >
                  <ChevronRight className="w-4 h-4" />
                  <span>ویرایش مرحلهٔ قبلی</span>
                </button>
              ) : (
                <span />
              )}
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-card)] px-6 py-2 text-xs sm:text-sm font-bold text-[var(--p-text)] hover:bg-[var(--p-surface-low)]"
              >
                بستن
              </button>
            </div>
          ) : (
            <div className="w-full space-y-2.5">
              {confirmDeleteStep && editingEvent && editingDeleteImpact && onDeleteCaseEventWithHierarchy && (
                <div className="rounded-xl border border-[var(--p-error)]/35 bg-[var(--p-error-bg)] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div className="flex items-start gap-2 text-[var(--p-error-text)]">
                    <AlertTriangle className="w-4 h-4 text-[var(--p-error)] shrink-0 mt-0.5" />
                    <span>
                      {editingDeleteImpact.dependentEventsCount > 0
                        ? `حذف این مرحله، ${toPersianDigits(editingDeleteImpact.dependentEventsCount)} مرحلهٔ بعدی را نیز حذف می‌کند (${editingDeleteImpact.dependentEventTitles.join(' ← ')}). ادامه می‌دهید؟`
                        : editingDeleteImpact.isLastActive
                          ? 'آیا مطمئن هستید که آخرین مرحله حذف شود؟ با حذف آن، وضعیت پرونده به مرحلهٔ قبلی بازمی‌گردد.'
                          : 'آیا مطمئن هستید که این مرحله حذف شود؟'}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        const res = onDeleteCaseEventWithHierarchy(
                          taxCase.id,
                          editingEvent.id,
                          'حذف مرحله از فرم پیگیری',
                          {
                            cascadeDependent:
                              editingDeleteImpact.dependentEventsCount > 0,
                            hardDelete: true,
                          },
                        );
                        if (!res.ok) {
                          setSubmitError(res.error || 'خطا در حذف مرحله.');
                          setConfirmDeleteStep(false);
                          return;
                        }
                        setConfirmDeleteStep(false);
                        onClose();
                      }}
                      className="rounded-lg bg-[var(--p-error)] hover:opacity-90 text-white px-3 py-1.5 text-xs font-bold"
                    >
                      {editingDeleteImpact.dependentEventsCount > 0
                        ? `حذف با ${toPersianDigits(editingDeleteImpact.dependentEventsCount)} مرحلهٔ بعدی`
                        : 'بله، حذف شود'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteStep(false)}
                      className="rounded-lg border border-[var(--p-border)] bg-[var(--p-surface-card)] px-3 py-1.5 text-xs font-semibold text-[var(--p-text)] hover:bg-[var(--p-surface-low)]"
                    >
                      انصراف
                    </button>
                  </div>
                </div>
              )}

              <div className="w-full flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="submit"
                    disabled={isSubmitting || !selectedType}
                    className="rounded-xl bg-[var(--p-primary)] hover:bg-[var(--p-primary-hover)] text-[var(--p-on-primary)] px-7 py-2 text-xs sm:text-sm font-extrabold transition-colors shadow-sm disabled:opacity-60 min-h-[40px]"
                  >
                    {isSubmitting
                      ? 'در حال ذخیره...'
                      : isInsertBeforeMode
                        ? requiresPairedBoardReinvite
                          ? 'ثبت قرار کارشناسی و جلسه استماع در سوابق'
                          : 'درج این مرحله در سوابق'
                        : isEditingPastEvent
                          ? 'ذخیرهٔ تغییرات مرحله'
                          : 'ثبت'}
                  </button>
                  {isEditingPastEvent &&
                    editingEvent &&
                    onDeleteCaseEventWithHierarchy && (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteStep((v) => !v)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--p-error)]/35 bg-[var(--p-error-bg)] px-4 py-2 text-xs sm:text-sm font-bold text-[var(--p-error-text)] hover:opacity-90 transition-colors min-h-[40px]"
                      >
                        <Trash2 className="w-4 h-4 shrink-0" />
                        <span>حذف این مرحله</span>
                      </button>
                    )}
                  <button
                    type="button"
                    onClick={onClose}
                    className="rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-card)] px-5 py-2 text-xs sm:text-sm font-bold text-[var(--p-text)] hover:bg-[var(--p-surface-low)] transition-colors min-h-[40px]"
                  >
                    {isEditingPastEvent ? 'بستن' : 'انصراف'}
                  </button>
                </div>
                {isInsertBeforeMode && (
                  <span className="text-[11px] font-semibold text-[var(--p-tertiary-text)]">
                    مرحلهٔ جدید دقیقاً پیش از مرحلهٔ انتخاب‌شده در خط زمانی ثبت می‌شود.
                  </span>
                )}
                {isEditingPastEvent && (
                  <span className="text-[11px] font-semibold text-[var(--p-warning-text)]">
                    در حال ویرایش رویداد ثبت‌شده — پس از ذخیره می‌توانید با «مرحلهٔ قبلی / بعدی» مراحل دیگر را نیز ببینید.
                  </span>
                )}
              </div>
            </div>
          )}
        </footer>
      </form>

      {/* Full-Screen Objection Text Editor */}
      {isObjectionEditorOpen && (
        <div
          dir="rtl"
          role="dialog"
          aria-modal="true"
          aria-label="متن اعتراض"
          className="fixed inset-0 z-[70] w-screen h-dvh bg-[var(--p-bg)] text-[var(--p-text)] flex flex-col overflow-hidden"
        >
          <header className="shrink-0 bg-[var(--p-surface-card)] border-b border-[var(--p-border)] px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-9 h-9 rounded-xl bg-[var(--p-surface-container)] text-[var(--p-primary-text)] inline-flex items-center justify-center shrink-0">
                <FileText className="w-4.5 h-4.5" />
              </span>
              <div className="min-w-0">
                <h2 className="text-sm sm:text-base font-extrabold text-[var(--p-text)] truncate">
                  متن اعتراض
                </h2>
                <p className="text-[11px] text-[var(--p-text-muted)] truncate">
                  میتوانید متن بلند اعتراض یا لایحه را در اینجا تایپ یا پیست
                  کنید.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setIsObjectionEditorOpen(false)}
                className="inline-flex items-center justify-center rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-card)] px-4 h-9 text-xs font-semibold text-[var(--p-text)] hover:bg-[var(--p-surface-low)] transition-colors"
              >
                انصراف
              </button>
              <button
                type="button"
                onClick={() => {
                  setObjectionText(objectionEditorDraft);
                  setIsObjectionEditorOpen(false);
                }}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[var(--p-primary)] hover:bg-[var(--p-primary-hover)] text-[var(--p-on-primary)] px-4 h-9 text-xs font-bold transition-colors"
              >
                <Check className="w-4 h-4" />
                <span>
                  {objectionEditorHadSavedText ? 'ثبت تغییرات' : 'ثبت'}
                </span>
              </button>
            </div>
          </header>

          <div className="flex-1 min-h-0 flex flex-col p-4 sm:p-6">
            <textarea
              dir="rtl"
              autoFocus
              value={objectionEditorDraft}
              onChange={(e) => setObjectionEditorDraft(e.target.value)}
              placeholder="متن کامل اعتراض یا لایحه دفاعی را اینجا تایپ یا پیست کنید..."
              className="flex-1 w-full min-h-0 rounded-2xl border border-[var(--p-border)] bg-[var(--p-surface-card)] p-4 sm:p-6 text-sm leading-8 text-[var(--p-text)] placeholder:text-[var(--p-text-muted)]/60 focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]/40 focus:border-[var(--p-primary)] resize-none overflow-y-auto"
            />
          </div>

          <footer className="shrink-0 bg-[var(--p-surface-card)] border-t border-[var(--p-border)] px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] text-[var(--p-text-muted)] font-mono-num">
              {toPersianDigits(objectionEditorDraft.length)} نویسه
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIsObjectionEditorOpen(false)}
                className="inline-flex items-center justify-center rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-card)] px-4 h-9 text-xs font-semibold text-[var(--p-text)] hover:bg-[var(--p-surface-low)] transition-colors"
              >
                انصراف
              </button>
              <button
                type="button"
                onClick={() => {
                  setObjectionText(objectionEditorDraft);
                  setIsObjectionEditorOpen(false);
                }}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[var(--p-primary)] hover:bg-[var(--p-primary-hover)] text-[var(--p-on-primary)] px-4 h-9 text-xs font-bold transition-colors"
              >
                <Check className="w-4 h-4" />
                <span>
                  {objectionEditorHadSavedText ? 'ثبت تغییرات' : 'ثبت'}
                </span>
              </button>
            </div>
          </footer>
        </div>
      )}
    </div>
  );
};
