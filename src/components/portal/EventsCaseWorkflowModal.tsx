import React, {useEffect, useMemo, useState} from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  BellRing,
  CheckCircle2,
  Eye,
  FileCheck2,
  History,
  Info,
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
  HORIZONTAL_STAGE_STEPS,
  STAGE_LEGAL_NOTES,
} from '../../config/stageFlowConfig';
import {
  FinancialFieldKey,
  getTaxTypeFormConfig,
} from '../../config/taxCaseFormConfig';
import {
  AttachmentMeta,
  CaseClosingReason,
  CaseEventType,
  CaseObjectorParty,
  DivanResidencyType,
  TaxCase,
  TaxCaseEvent,
  TaxCaseNumbersSnapshot,
} from '../../types/tax';
import {formatDocumentTitle} from '../../utils/caseChains';
import {
  calculateFiguresWithFormula,
  CaseEventValidationInput,
  deriveTaxCaseState,
  validateCaseEventInput,
} from '../../utils/caseLifecycle';
import {
  addDaysToJalali,
  addMonthsToJalaliString,
  formatRials,
  getTodayJalali,
  getTodayJalaliString,
  parseGroupedNumber,
  toEnglishDigits,
  toPersianDigits,
} from '../../utils/jalali';
import {saveAttachmentBlob} from '../../utils/storage';
import {FormattedNumberInput} from '../common/FormattedNumberInput';
import {JalaliDatePicker} from '../common/JalaliDatePicker';

interface EventsCaseWorkflowModalProps {
  businessName: string;
  taxCase: TaxCase;
  initialSelectedEventType?: CaseEventType;
  onClose: () => void;
  onAppendEvent: (taxCaseId: string, newEvent: TaxCaseEvent) => void;
  onVoidLastEvent?: (taxCaseId: string, reason: string) => void;
  onRequestDeleteCase?: (taxCase: TaxCase) => void;
  onPreviewAttachment?: (attachment: AttachmentMeta) => void;
}

type FiguresInputMap = Record<FinancialFieldKey, string>;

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

export const EventsCaseWorkflowModal: React.FC<
  EventsCaseWorkflowModalProps
> = ({
  businessName,
  taxCase,
  initialSelectedEventType,
  onClose,
  onAppendEvent,
  onVoidLastEvent,
  onRequestDeleteCase,
  onPreviewAttachment,
}) => {
  const today = getTodayJalali();
  const todayStr = getTodayJalaliString();
  const defaultFutureHearing = addDaysToJalali(today.jy, today.jm, today.jd, 15);

  const derived = useMemo(
    () => deriveTaxCaseState(taxCase, todayStr),
    [taxCase, todayStr],
  );
  const formConfig = useMemo(
    () => getTaxTypeFormConfig(taxCase.taxType),
    [taxCase.taxType],
  );

  const [selectedType, setSelectedType] = useState<CaseEventType | null>(() => {
    if (
      initialSelectedEventType &&
      derived.allowedActions.some((a) => a.eventType === initialSelectedEventType)
    ) {
      return initialSelectedEventType;
    }
    return derived.allowedActions[0]?.eventType ?? null;
  });

  // Sync selected action whenever allowedActions change (e.g. after voiding last event)
  useEffect(() => {
    if (
      selectedType &&
      derived.allowedActions.some((a) => a.eventType === selectedType)
    ) {
      return;
    }
    setSelectedType(derived.allowedActions[0]?.eventType ?? null);
  }, [derived.allowedActions, selectedType]);

  // Common event fields
  const [eventDate, setEventDate] = useState(todayStr);
  const [notificationDate, setNotificationDate] = useState(todayStr);
  const [issueDate, setIssueDate] = useState(todayStr);
  const [documentNumber, setDocumentNumber] = useState('');
  const [description, setDescription] = useState('');
  const [outOfDeadlineNote, setOutOfDeadlineNote] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  // Action-specific fields
  const [expertName, setExpertName] = useState('');
  const [expertExecutionDate, setExpertExecutionDate] = useState('');
  const [expertResult, setExpertResult] = useState('');
  const [art238Outcome, setArt238Outcome] = useState<
    'agreement' | 'compliance' | 'disagreement'
  >('agreement');
  const [hearingDate, setHearingDate] = useState(defaultFutureHearing);
  const [hearingTime, setHearingTime] = useState('10:00');
  const [hearingLocation, setHearingLocation] = useState('');
  const [verdictOutcome, setVerdictOutcome] = useState<
    'confirm_as_is' | 'adjust'
  >('confirm_as_is');
  const [primaryPostVerdictChoice, setPrimaryPostVerdictChoice] = useState<
    'no_objection' | 'objection'
  >('no_objection');
  const [objector, setObjector] = useState<CaseObjectorParty>('مودی');
  const [residency, setResidency] = useState<DivanResidencyType>('inside');
  const [supremeOutcome, setSupremeOutcome] = useState<'remand' | 'affirm'>(
    'affirm',
  );
  const [divanOutcome, setDivanOutcome] = useState<'remand' | 'reject'>(
    'reject',
  );
  const [directVerdictRequested, setDirectVerdictRequested] = useState(true);
  const [directVerdictAccepted, setDirectVerdictAccepted] = useState(true);
  const [closingReason, setClosingReason] =
    useState<CaseClosingReason>('قطعی شد');
  const [closingReasonNote, setClosingReasonNote] = useState('');

  // Versioned figures draft (defaults to previous effectiveFigures!)
  const [figuresInputs, setFiguresInputs] = useState<FiguresInputMap>(() =>
    snapshotToInputs(derived.effectiveFigures),
  );

  // Reset form defaults cleanly when switching action or when effectiveFigures updates
  useEffect(() => {
    setFiguresInputs(snapshotToInputs(derived.effectiveFigures));
    setSubmitError('');
  }, [selectedType, derived.effectiveFigures]);

  // History & Rollback drawers
  const [historyOpen, setHistoryOpen] = useState(false);
  const [voidPanelOpen, setVoidPanelOpen] = useState(false);
  const [voidReason, setVoidReason] = useState('');
  const [voidError, setVoidError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [showErrors, setShowErrors] = useState(false);

  const computedFiguresSnapshot = useMemo<TaxCaseNumbersSnapshot>(() => {
    const vals = inputsToValues(figuresInputs);
    return calculateFiguresWithFormula(taxCase, vals);
  }, [figuresInputs, taxCase]);

  const usesFiguresEditor = useMemo(() => {
    if (!selectedType) return false;
    if (selectedType === 'art238_result') {
      return art238Outcome === 'agreement';
    }
    return (
      selectedType === 'board_verdict' ||
      selectedType === 'final_sheet_issued' ||
      selectedType === 'divan_final_verdict' ||
      selectedType === 'art251_verdict'
    );
  }, [selectedType, art238Outcome]);

  const figuresEditable = useMemo(() => {
    if (!usesFiguresEditor) return false;
    if (selectedType === 'board_verdict' && verdictOutcome === 'confirm_as_is') {
      return false;
    }
    return true;
  }, [usesFiguresEditor, selectedType, verdictOutcome]);

  const effectiveEventFigures = useMemo<TaxCaseNumbersSnapshot | undefined>(() => {
    if (!usesFiguresEditor) return undefined;
    if (selectedType === 'board_verdict' && verdictOutcome === 'confirm_as_is') {
      return derived.effectiveFigures;
    }
    return computedFiguresSnapshot;
  }, [
    usesFiguresEditor,
    selectedType,
    verdictOutcome,
    derived.effectiveFigures,
    computedFiguresSnapshot,
  ]);

  const validationInput = useMemo<CaseEventValidationInput | null>(() => {
    if (!selectedType) return null;
    const effectiveEvtDate =
      selectedType === 'board_invite'
        ? notificationDate || eventDate
        : selectedType === 'final_sheet_issued'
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
          figures: art238Outcome === 'agreement' ? effectiveEventFigures : undefined,
        };
      case 'board_invite':
        return {
          ...baseInput,
          notificationDate,
          documentNumber: toEnglishDigits(documentNumber).trim() || undefined,
          hearingDate,
          hearingTime: toEnglishDigits(hearingTime).trim(),
          hearingLocation: hearingLocation.trim(),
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
          directVerdictRequested,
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
          figures: effectiveEventFigures,
        };
      case 'case_closed':
        return {
          ...baseInput,
          closingReason,
          closingReasonNote: closingReasonNote.trim() || undefined,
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
    verdictOutcome,
    primaryPostVerdictChoice,
    objector,
    residency,
    supremeOutcome,
    divanOutcome,
    directVerdictRequested,
    directVerdictAccepted,
    closingReason,
    closingReasonNote,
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
    return validateCaseEventInput(taxCase, validationInput, todayStr);
  }, [taxCase, validationInput, todayStr]);

  // Supreme Council deadline preview when registering final_sheet_issued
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
    if (file.size > 15 * 1024 * 1024) {
      setSubmitError('حجم فایل پیوست نباید بیشتر از ۱۵ مگابایت باشد.');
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setShowErrors(true);
    setSubmitError('');

    if (!selectedType || !validationInput) return;
    if (!validationResult.valid) {
      const firstErr = Object.values(validationResult.fieldErrors)[0];
      setSubmitError(firstErr || 'لطفاً خطاهای فرم را برطرف کنید.');
      return;
    }

    setIsSubmitting(true);
    try {
      let attachment: AttachmentMeta | undefined;
      if (selectedFile) {
        const attachmentId = `att_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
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

      const newEvent: TaxCaseEvent = {
        id: `evt_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        type: selectedType,
        eventDate: validationInput.eventDate,
        notificationDate: validationInput.notificationDate,
        issueDate: validationInput.issueDate,
        description: validationInput.description,
        attachment,
        figures: validationInput.figures,
        expertName: validationInput.expertName,
        expertExecutionDate: validationInput.expertExecutionDate,
        expertResult: validationInput.expertResult,
        art238Outcome: validationInput.art238Outcome,
        boardLevel: isBoardEvent ? derived.boardLevel ?? 'primary' : undefined,
        hearingDate: validationInput.hearingDate,
        hearingTime: validationInput.hearingTime,
        hearingLocation: validationInput.hearingLocation,
        verdictOutcome: validationInput.verdictOutcome,
        primaryPostVerdictChoice: validationInput.primaryPostVerdictChoice,
        objector: validationInput.objector,
        documentNumber: validationInput.documentNumber,
        finalAmountRials: validationInput.finalAmountRials,
        residency: validationInput.residency,
        supremeOutcome: validationInput.supremeOutcome,
        divanOutcome: validationInput.divanOutcome,
        directVerdictRequested: validationInput.directVerdictRequested,
        directVerdictAccepted: validationInput.directVerdictAccepted,
        closingReason: validationInput.closingReason,
        closingReasonNote: validationInput.closingReasonNote,
        outOfDeadline: validationResult.outOfDeadline || undefined,
        outOfDeadlineNote: validationResult.outOfDeadline
          ? outOfDeadlineNote.trim() || undefined
          : undefined,
        createdAt: new Date().toISOString(),
      };

      onAppendEvent(taxCase.id, newEvent);
      onClose();
    } catch {
      setSubmitError('خطا در ذخیره‌سازی رویداد یا فایل پیوست. دوباره تلاش کنید.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const lastActiveEvent =
    derived.activeEvents.length > 0
      ? derived.activeEvents[derived.activeEvents.length - 1]
      : null;

  const isBoardStage =
    derived.boardLevel !== undefined &&
    derived.stageId.startsWith('board_');

  return (
    <div
      className="fixed inset-0 z-50 w-screen h-dvh bg-[#F4EAD5] dark:bg-[#090A10] flex flex-col overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-label="تعیین وضعیت و ثبت رویداد پرونده مالیاتی"
    >
      {/* Top Bar */}
      <header className="shrink-0 bg-[#FAF4E6] dark:bg-[#0E1630] border-b border-slate-200 dark:border-[#2F6BFF]/35 px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-[#1E3B2F] dark:bg-[#2F6BFF]/25 border border-[#1E3B2F] dark:border-[#2F6BFF]/45 flex items-center justify-center shrink-0">
            <ArrowLeftRight className="w-4 h-4 text-[#F4EAD5] dark:text-[#90AEFF]" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 truncate">
              <span className="truncate">{businessName}</span>
              <span aria-hidden="true">·</span>
              <span className="font-semibold text-[#1E3B2F] dark:text-[#90AEFF]">
                {taxCase.taxType}
                {taxCase.season ? ` (${taxCase.season})` : ''}
              </span>
              <span aria-hidden="true">·</span>
              <span>سال مالی {toPersianDigits(taxCase.fiscalYear)}</span>
            </div>
            <h2 className="text-sm sm:text-base font-extrabold text-[#1E3B2F] dark:text-[#F6F4EE] truncate">
              روند پیگیری پرونده: {formatDocumentTitle(taxCase)} شماره{' '}
              {taxCase.documentNumber ? toPersianDigits(taxCase.documentNumber) : '—'}
            </h2>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {onRequestDeleteCase && (
            <button
              type="button"
              onClick={() => onRequestDeleteCase(taxCase)}
              className="inline-flex items-center gap-1 rounded-xl border border-rose-200 dark:border-rose-900/70 px-3 py-1.5 text-xs font-semibold text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 min-h-[36px]"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">حذف پرونده</span>
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 min-h-[36px]"
          >
            <X className="w-4 h-4" />
            <span>بستن</span>
          </button>
        </div>
      </header>

      {/* Main Scrollable Body */}
      <form
        onSubmit={handleSubmit}
        className="flex-1 overflow-y-auto px-4 sm:px-6 lg:px-8 py-3.5 flex flex-col"
      >
        <div className="max-w-6xl w-full mx-auto flex-1 flex flex-col gap-3">
          {/* BAND 1: Summary + Rollback + History + 5-Step Stepper */}
          <section className="shrink-0 rounded-2xl bg-[#FAF4E6] dark:bg-[#0E1630] border border-slate-200 dark:border-[#2F6BFF]/40 px-3.5 py-2.5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                <span className="font-extrabold text-[#1E3B2F] dark:text-white">
                  وضعیت فعلی: {derived.statusLabel}
                </span>
                <span className="text-slate-300 dark:text-slate-700">|</span>
                <span className="text-slate-600 dark:text-slate-300 tabular-nums">
                  بدهی مؤثر فعلی:{' '}
                  <strong className="text-[#1E3B2F] dark:text-white">
                    {formatRials(derived.effectiveDebtRials)}
                  </strong>
                </span>
                <span className="text-slate-300 dark:text-slate-700">|</span>
                <span className="font-mono-num text-[#6B4210] dark:text-[#FF9240] font-semibold">
                  {derived.nextDeadline.date
                    ? `مهلت بعدی: ${toPersianDigits(derived.nextDeadline.date)}`
                    : derived.nextDeadline.label}
                </span>
                {derived.nextDeadline.note && (
                  <span className="text-[11px] font-bold text-amber-800 dark:text-amber-300">
                    ({derived.nextDeadline.note})
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2">
                {lastActiveEvent && onVoidLastEvent && (
                  <button
                    type="button"
                    onClick={() => {
                      setVoidError('');
                      setVoidPanelOpen((prev) => !prev);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-amber-300 dark:border-amber-700/70 bg-amber-50 dark:bg-amber-950/35 px-2.5 py-1 text-[11px] font-bold text-amber-800 dark:text-amber-300 hover:bg-amber-100"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>برگشت آخرین اقدام</span>
                  </button>
                )}
                {derived.allEventsNewestFirst.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setHistoryOpen((v) => !v)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-[#2F6BFF]/35 bg-[#F4EAD5]/70 dark:bg-[#090A10] px-2.5 py-1 text-[11px] font-bold text-[#1E3B2F] dark:text-[#F6F4EE]"
                  >
                    <History className="w-3.5 h-3.5 text-[#1E3B2F] dark:text-[#90AEFF]" />
                    <span>
                      {historyOpen
                        ? 'بستن سوابق'
                        : `مشاهده رویدادها (${toPersianDigits(derived.allEventsNewestFirst.length)})`}
                    </span>
                  </button>
                )}
              </div>
            </div>

            {/* 5-Step Stepper */}
            <div className="grid grid-cols-5 gap-1.5 pt-1 border-t border-slate-200/80 dark:border-[#2F6BFF]/25">
              {HORIZONTAL_STAGE_STEPS.map((label, idx) => {
                const done = idx < derived.stepIndex;
                const current = idx === derived.stepIndex;
                return (
                  <div
                    key={label}
                    className={`rounded-lg px-2 py-1 text-[10px] sm:text-[11px] flex items-center gap-1.5 truncate border ${
                      current
                        ? 'border-[#1E3B2F] bg-[#EDE0C6] dark:border-[#2F6BFF] dark:bg-[#111B3D] text-[#1E3B2F] dark:text-white font-extrabold'
                        : done
                          ? 'border-slate-200 dark:border-[#2F6BFF]/30 bg-[#F4EAD5]/70 dark:bg-[#090A10]/60 text-[#1E3B2F] dark:text-slate-300 font-semibold'
                          : 'border-transparent bg-[#F4EAD5]/35 dark:bg-[#090A10]/30 text-slate-400 dark:text-slate-600'
                    }`}
                  >
                    <span
                      className={`w-4 h-4 rounded-full text-[9px] flex items-center justify-center shrink-0 tabular-nums ${
                        current
                          ? 'bg-[#1E3B2F] text-[#F4EAD5] dark:bg-[#2F6BFF] dark:text-white'
                          : done
                            ? 'bg-[#1E3B2F]/15 text-[#1E3B2F] dark:bg-[#2F6BFF]/25 dark:text-[#90AEFF]'
                            : 'bg-slate-200 dark:bg-slate-800 text-slate-500'
                      }`}
                    >
                      {done ? '✓' : toPersianDigits(idx + 1)}
                    </span>
                    <span className="truncate">{label}</span>
                  </div>
                );
              })}
            </div>

            {/* Inline Soft-Void Rollback Drawer */}
            {voidPanelOpen && lastActiveEvent && (
              <div className="rounded-xl border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/40 p-3 space-y-2">
                <p className="text-xs font-bold text-amber-900 dark:text-amber-200">
                  برگشت آخرین اقدام: {EVENT_ACTION_CATALOG[lastActiveEvent.type]?.title}{' '}
                  (رویداد بدون حذف فیزیکی با وضعیت برگشت‌خورده علامت می‌خورد)
                </p>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={voidReason}
                    onChange={(e) => {
                      setVoidReason(e.target.value);
                      setVoidError('');
                    }}
                    placeholder="دلیل برگشت آخرین اقدام..."
                    className="flex-1 rounded-xl border border-amber-300 dark:border-amber-700 bg-white dark:bg-[#090A10] px-3 py-1.5 text-xs text-slate-900 dark:text-white"
                  />
                  <button
                    type="button"
                    onClick={handleConfirmVoid}
                    className="rounded-xl bg-amber-600 hover:bg-amber-700 text-white px-3 py-1.5 text-xs font-bold shrink-0"
                  >
                    تأیید برگشت
                  </button>
                  <button
                    type="button"
                    onClick={() => setVoidPanelOpen(false)}
                    className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs"
                  >
                    انصراف
                  </button>
                </div>
                {voidError && (
                  <p className="text-xs font-bold text-rose-600 dark:text-rose-400">
                    {voidError}
                  </p>
                )}
              </div>
            )}

            {/* Events History Drawer */}
            {historyOpen && derived.allEventsNewestFirst.length > 0 && (
              <div className="rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 p-2.5 max-h-40 overflow-y-auto space-y-1.5">
                {derived.allEventsNewestFirst.map((evt, idx) => (
                  <div
                    key={evt.id}
                    className={`flex flex-wrap items-center justify-between gap-2 text-[11px] pb-1.5 last:pb-0 border-b last:border-b-0 border-slate-200/70 dark:border-slate-800 ${
                      evt.voided ? 'opacity-60 line-through' : ''
                    }`}
                  >
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-bold text-teal-700 dark:text-teal-400 tabular-nums">
                        {toPersianDigits(derived.allEventsNewestFirst.length - idx)}.
                      </span>
                      <span className="font-bold text-slate-900 dark:text-white">
                        {EVENT_ACTION_CATALOG[evt.type]?.title ?? evt.type}
                      </span>
                      <span className="font-mono-num text-slate-500">
                        · {toPersianDigits(evt.eventDate)}
                      </span>
                      {evt.voided && (
                        <span className="text-[10px] font-bold text-amber-700 dark:text-amber-300 no-underline">
                          (برگشت‌خورده: {evt.voidReason})
                        </span>
                      )}
                    </div>
                    {evt.attachment && onPreviewAttachment && (
                      <button
                        type="button"
                        onClick={() => onPreviewAttachment(evt.attachment!)}
                        className="inline-flex items-center gap-1 text-[10px] font-bold text-teal-700 dark:text-teal-400 hover:underline"
                      >
                        <Eye className="w-3 h-3" />
                        <span>مشاهده سند</span>
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Pending Proposal or Informational Notes */}
          {(derived.pendingNoActionProposal ||
            derived.notes.length > 0 ||
            derived.informationalDeadline?.date) && (
            <section className="shrink-0 rounded-2xl border border-slate-200 dark:border-[#2F6BFF]/35 bg-[#EDE0C6]/75 dark:bg-[#111B3D]/70 px-3.5 py-2.5 space-y-1.5 text-xs">
              {derived.pendingNoActionProposal && (
                <div className="flex items-center gap-2 font-bold text-amber-900 dark:text-amber-200">
                  <BellRing className="w-4 h-4 text-amber-700 dark:text-amber-300 shrink-0" />
                  <span>
                    مهلت اعتراض به برگ سپری شده است؛ در صورت عدم اعتراض می‌توانید گزینهٔ «پایان مهلت بدون اقدام» را انتخاب کنید.
                  </span>
                </div>
              )}
              {derived.informationalDeadline?.date && (
                <div className="flex items-center gap-2 text-[#1E3B2F] dark:text-[#90AEFF] font-mono-num">
                  <Info className="w-4 h-4 shrink-0" />
                  <span>
                    اطلاع‌رسانی: {derived.informationalDeadline.label} —{' '}
                    {toPersianDigits(derived.informationalDeadline.date)}
                  </span>
                </div>
              )}
              {derived.notes.map((n) => (
                <div key={n} className="flex items-start gap-2 text-[#1E3B2F] dark:text-[#F6F4EE]">
                  <Info className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{n}</span>
                </div>
              ))}
            </section>
          )}

          {/* BAND 2: Allowed Next Actions */}
          <section className="shrink-0 rounded-2xl bg-[#FAF4E6] dark:bg-[#0E1630] border border-slate-200 dark:border-[#2F6BFF]/40 px-3.5 py-2.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-extrabold text-[#1E3B2F] dark:text-[#F6F4EE]">
                اقدامات مجاز در مرحلهٔ فعلی
                {isBoardStage && derived.boardLevel
                  ? ` (${BOARD_LEVEL_LABELS[derived.boardLevel]})`
                  : ''}
              </h3>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                رویدادهای ثبت‌شده قابل ویرایش مستقیم نیستند (صرفاً برگشت آخرین اقدام)
              </span>
            </div>

            {derived.allowedActions.length === 0 ? (
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F4EAD5]/60 dark:bg-[#090A10]/60 p-4 text-center text-xs font-bold text-slate-600 dark:text-slate-300">
                این پرونده مختومه است و اقدام جدیدی ندارد. در صورت نیاز به اصلاح آخرین مرحله می‌توانید از دکمهٔ «برگشت آخرین اقدام» در بالا استفاده کنید.
              </div>
            ) : (
              <div
                className={`grid grid-cols-1 gap-2 ${
                  derived.allowedActions.length === 1
                    ? 'sm:grid-cols-1'
                    : derived.allowedActions.length === 2
                      ? 'sm:grid-cols-2'
                      : derived.allowedActions.length === 3
                        ? 'sm:grid-cols-3'
                        : 'sm:grid-cols-2 lg:grid-cols-4'
                }`}
              >
                {derived.allowedActions.map((opt) => {
                  const active = selectedType === opt.eventType;
                  return (
                    <button
                      key={opt.eventType}
                      type="button"
                      onClick={() => {
                        setSelectedType(opt.eventType);
                        setShowErrors(false);
                      }}
                      className={`text-right rounded-xl border px-3 py-2.5 flex items-start justify-between gap-2 transition-all min-w-0 ${
                        active
                          ? 'border-[#1E3B2F] bg-[#EDE0C6] ring-2 ring-[#1E3B2F]/25 dark:border-[#2F6BFF] dark:bg-[#111B3D] dark:ring-[#2F6BFF]/35'
                          : 'border-slate-200 dark:border-slate-800 bg-[#FAF4E6] dark:bg-[#0E1630] hover:border-slate-300 dark:hover:border-slate-700'
                      }`}
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <p className="text-xs font-extrabold text-slate-900 dark:text-white">
                            {opt.title}
                          </p>
                          {opt.badgeText && (
                            <span className="rounded-md bg-[#1E3B2F] dark:bg-[#2F6BFF] text-[#F4EAD5] dark:text-white px-1.5 py-0.5 text-[10px] font-bold">
                              {opt.badgeText}
                            </span>
                          )}
                        </div>
                        <p className="text-[10px] text-slate-500 dark:text-slate-400 leading-relaxed">
                          {opt.subtitle}
                        </p>
                      </div>
                      <CheckCircle2
                        className={`w-4 h-4 shrink-0 mt-0.5 ${
                          active
                            ? 'text-[#1E3B2F] dark:text-[#90AEFF]'
                            : 'text-slate-300 dark:text-slate-700'
                        }`}
                      />
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {/* BAND 3: Action-Specific Form */}
          {selectedType && (
            <section className="flex-1 rounded-2xl bg-[#FAF4E6] dark:bg-[#0E1630] border border-slate-200 dark:border-[#2F6BFF]/40 px-4 py-3.5 space-y-4">
              {/* Out-of-deadline & validation warnings */}
              {validationResult.warnings.length > 0 && (
                <div className="rounded-xl border border-amber-300 dark:border-amber-700/70 bg-amber-50 dark:bg-amber-950/40 p-3 space-y-2">
                  {validationResult.warnings.map((w) => (
                    <div
                      key={w}
                      className="flex items-start gap-2 text-xs font-bold text-amber-900 dark:text-amber-200"
                    >
                      <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                      <span>{w} — ثبت بلامانع است.</span>
                    </div>
                  ))}
                  {validationResult.outOfDeadline && (
                    <div>
                      <label className="block text-[11px] font-bold text-amber-900 dark:text-amber-200 mb-1">
                        توضیح علت اقدام خارج از مهلت (اختیاری)
                      </label>
                      <input
                        type="text"
                        value={outOfDeadlineNote}
                        onChange={(e) => setOutOfDeadlineNote(e.target.value)}
                        placeholder="توضیح یا مستند تأخیر..."
                        className="w-full rounded-xl border border-amber-300 dark:border-amber-700 bg-white dark:bg-[#090A10] px-3 py-1.5 text-xs text-slate-900 dark:text-white"
                      />
                    </div>
                  )}
                </div>
              )}

              {/* Core Fields Grid by Event Type */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {/* Date Field: either Event Date or Final Sheet / Board Invite specialized dates */}
                {selectedType !== 'board_invite' &&
                  selectedType !== 'final_sheet_issued' && (
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                        {selectedType === 'art238_expert_order' ||
                        selectedType === 'board_expert_order'
                          ? 'تاریخ قرار کارشناسی *'
                          : selectedType === 'divan_official_expert'
                            ? 'تاریخ ارجاع به کارشناس رسمی *'
                            : 'تاریخ رویداد *'}
                      </label>
                      <JalaliDatePicker
                        compact
                        value={eventDate}
                        onChange={setEventDate}
                        ariaLabel="تاریخ رویداد"
                      />
                      {showErrors && validationResult.fieldErrors.eventDate && (
                        <p className="mt-1 text-[11px] text-rose-600 dark:text-rose-400">
                          {validationResult.fieldErrors.eventDate}
                        </p>
                      )}
                    </div>
                  )}

                {/* Final Sheet dates + number */}
                {selectedType === 'final_sheet_issued' && (
                  <>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                        شمارهٔ برگ قطعی *
                      </label>
                      <input
                        type="text"
                        dir="ltr"
                        value={documentNumber}
                        onChange={(e) => setDocumentNumber(e.target.value)}
                        placeholder="مثلاً 1403-99012"
                        className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs font-mono-num text-left text-slate-900 dark:text-white min-h-[38px]"
                      />
                      {showErrors && validationResult.fieldErrors.documentNumber && (
                        <p className="mt-1 text-[11px] text-rose-600 dark:text-rose-400">
                          {validationResult.fieldErrors.documentNumber}
                        </p>
                      )}
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                        تاریخ صدور برگ قطعی *
                      </label>
                      <JalaliDatePicker
                        compact
                        value={issueDate}
                        onChange={setIssueDate}
                        ariaLabel="تاریخ صدور برگ قطعی"
                      />
                      {showErrors && validationResult.fieldErrors.issueDate && (
                        <p className="mt-1 text-[11px] text-rose-600 dark:text-rose-400">
                          {validationResult.fieldErrors.issueDate}
                        </p>
                      )}
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                        تاریخ ابلاغ برگ قطعی *
                      </label>
                      <JalaliDatePicker
                        compact
                        value={notificationDate}
                        onChange={setNotificationDate}
                        ariaLabel="تاریخ ابلاغ برگ قطعی"
                      />
                      {showErrors &&
                        validationResult.fieldErrors.notificationDate && (
                          <p className="mt-1 text-[11px] text-rose-600 dark:text-rose-400">
                            {validationResult.fieldErrors.notificationDate}
                          </p>
                        )}
                    </div>
                  </>
                )}

                {/* Board Invite fields */}
                {selectedType === 'board_invite' && (
                  <>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                        تاریخ ابلاغ دعوت‌نامه *
                      </label>
                      <JalaliDatePicker
                        compact
                        value={notificationDate}
                        onChange={setNotificationDate}
                        ariaLabel="تاریخ ابلاغ دعوت‌نامه"
                      />
                      {showErrors &&
                        validationResult.fieldErrors.notificationDate && (
                          <p className="mt-1 text-[11px] text-rose-600 dark:text-rose-400">
                            {validationResult.fieldErrors.notificationDate}
                          </p>
                        )}
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                        تاریخ جلسهٔ هیأت *
                      </label>
                      <JalaliDatePicker
                        compact
                        value={hearingDate}
                        onChange={setHearingDate}
                        ariaLabel="تاریخ جلسه هیأت"
                      />
                      {showErrors && validationResult.fieldErrors.hearingDate && (
                        <p className="mt-1 text-[11px] text-rose-600 dark:text-rose-400">
                          {validationResult.fieldErrors.hearingDate}
                        </p>
                      )}
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                        ساعت جلسهٔ هیأت *
                      </label>
                      <input
                        type="text"
                        dir="ltr"
                        value={hearingTime}
                        onChange={(e) => setHearingTime(e.target.value)}
                        placeholder="10:30"
                        className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs font-mono-num text-left text-slate-900 dark:text-white min-h-[38px]"
                      />
                      {showErrors && validationResult.fieldErrors.hearingTime && (
                        <p className="mt-1 text-[11px] text-rose-600 dark:text-rose-400">
                          {validationResult.fieldErrors.hearingTime}
                        </p>
                      )}
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                        مکان جلسهٔ هیأت *
                      </label>
                      <input
                        type="text"
                        value={hearingLocation}
                        onChange={(e) => setHearingLocation(e.target.value)}
                        placeholder="مثلاً اداره کل مالیات، طبقه ۲، شعبه ۳"
                        className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-white min-h-[38px]"
                      />
                      {showErrors && validationResult.fieldErrors.hearingLocation && (
                        <p className="mt-1 text-[11px] text-rose-600 dark:text-rose-400">
                          {validationResult.fieldErrors.hearingLocation}
                        </p>
                      )}
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                        شماره ابلاغ دعوت‌نامه (اختیاری)
                      </label>
                      <input
                        type="text"
                        dir="ltr"
                        value={documentNumber}
                        onChange={(e) => setDocumentNumber(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs font-mono-num text-left text-slate-900 dark:text-white min-h-[38px]"
                      />
                    </div>
                  </>
                )}

                {/* Notification date for board_verdict & optional verdicts */}
                {(selectedType === 'board_verdict' ||
                  selectedType === 'supreme_verdict' ||
                  selectedType === 'divan_verdict' ||
                  selectedType === 'divan_final_verdict' ||
                  selectedType === 'art251_verdict') && (
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                      تاریخ ابلاغ رأی {selectedType === 'board_verdict' ? '*' : '(اختیاری)'}
                    </label>
                    <JalaliDatePicker
                      compact
                      value={notificationDate}
                      onChange={setNotificationDate}
                      ariaLabel="تاریخ ابلاغ رأی"
                    />
                    {showErrors &&
                      validationResult.fieldErrors.notificationDate && (
                        <p className="mt-1 text-[11px] text-rose-600 dark:text-rose-400">
                          {validationResult.fieldErrors.notificationDate}
                        </p>
                      )}
                  </div>
                )}

                {/* Document / Reference Number for applicable actions */}
                {(selectedType === 'objection_238' ||
                  selectedType === 'board_expert_order' ||
                  selectedType === 'board_verdict' ||
                  selectedType === 'board_primary_post_verdict' ||
                  selectedType === 'supreme_complaint' ||
                  selectedType === 'supreme_verdict' ||
                  selectedType === 'divan_complaint' ||
                  selectedType === 'divan_verdict' ||
                  selectedType === 'divan_recomplaint' ||
                  selectedType === 'divan_direct_decision' ||
                  selectedType === 'divan_final_verdict' ||
                  selectedType === 'art251_objection' ||
                  selectedType === 'art251_verdict') && (
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                      {selectedType === 'supreme_complaint'
                        ? 'شماره ثبت شکایت شورای عالی *'
                        : 'شماره نامه / دادنامه / پیگیری (اختیاری)'}
                    </label>
                    <input
                      type="text"
                      dir="ltr"
                      value={documentNumber}
                      onChange={(e) => setDocumentNumber(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs font-mono-num text-left text-slate-900 dark:text-white min-h-[38px]"
                    />
                    {showErrors && validationResult.fieldErrors.documentNumber && (
                      <p className="mt-1 text-[11px] text-rose-600 dark:text-rose-400">
                        {validationResult.fieldErrors.documentNumber}
                      </p>
                    )}
                  </div>
                )}

                {/* Expert Order Fields */}
                {(selectedType === 'art238_expert_order' ||
                  selectedType === 'board_expert_order' ||
                  selectedType === 'divan_official_expert') && (
                  <>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                        {selectedType === 'divan_official_expert'
                          ? 'نام کارشناس رسمی دادگستری *'
                          : 'نام کارشناس / مجری قرار *'}
                      </label>
                      <input
                        type="text"
                        value={expertName}
                        onChange={(e) => setExpertName(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-white min-h-[38px]"
                      />
                      {showErrors && validationResult.fieldErrors.expertName && (
                        <p className="mt-1 text-[11px] text-rose-600 dark:text-rose-400">
                          {validationResult.fieldErrors.expertName}
                        </p>
                      )}
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                        تاریخ اجرا / بررسی (اختیاری)
                      </label>
                      <JalaliDatePicker
                        compact
                        value={expertExecutionDate}
                        onChange={setExpertExecutionDate}
                        ariaLabel="تاریخ اجرای قرار"
                      />
                      {showErrors &&
                        validationResult.fieldErrors.expertExecutionDate && (
                          <p className="mt-1 text-[11px] text-rose-600 dark:text-rose-400">
                            {validationResult.fieldErrors.expertExecutionDate}
                          </p>
                        )}
                    </div>
                    <div className="sm:col-span-2 lg:col-span-3">
                      <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                        نتیجه یا خلاصهٔ گزارش کارشناسی (اختیاری)
                      </label>
                      <input
                        type="text"
                        value={expertResult}
                        onChange={(e) => setExpertResult(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-white min-h-[38px]"
                      />
                    </div>
                  </>
                )}

                {/* Outcome Selectors */}
                {selectedType === 'deadline_expired_no_action' && (
                  <div className="sm:col-span-2 rounded-xl border border-slate-200 dark:border-[#2F6BFF]/35 bg-[#EDE0C6]/60 dark:bg-[#111B3D]/60 px-3 py-2 text-xs text-[#1E3B2F] dark:text-[#F6F4EE]">
                    نوع ابلاغ ثبت‌شده برای این برگ: <strong>{taxCase.notificationType ?? 'واقعی'}</strong> —{' '}
                    {(taxCase.notificationType ?? 'واقعی') === 'قانونی'
                      ? 'پرونده مستقیماً به «هیأت بدوی · منتظر دعوت» منتقل می‌شود.'
                      : 'پرونده به وضعیت «منتظر برگ قطعی» منتقل می‌شود.'}
                  </div>
                )}

                {selectedType === 'art238_result' && (
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                      نتیجهٔ رسیدگی ماده ۲۳۸ *
                    </label>
                    <div className="grid grid-cols-3 gap-2">
                      {(
                        [
                          {id: 'agreement', label: 'توافق (ارقام جدید)'},
                          {id: 'compliance', label: 'تمکین'},
                          {id: 'disagreement', label: 'عدم توافق (هیأت بدوی)'},
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setArt238Outcome(opt.id)}
                          className={`rounded-xl border px-2.5 py-2 text-xs font-bold ${
                            art238Outcome === opt.id
                              ? 'border-[#1E3B2F] bg-[#1E3B2F] text-[#F4EAD5] dark:border-[#2F6BFF] dark:bg-[#2F6BFF] dark:text-white'
                              : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {selectedType === 'board_verdict' && (
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                      نتیجهٔ رأی هیأت *
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setVerdictOutcome('confirm_as_is')}
                        className={`rounded-xl border px-2.5 py-2 text-xs font-bold ${
                          verdictOutcome === 'confirm_as_is'
                            ? 'border-[#1E3B2F] bg-[#1E3B2F] text-[#F4EAD5] dark:border-[#2F6BFF] dark:bg-[#2F6BFF] dark:text-white'
                            : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                        }`}
                      >
                        تأیید عین برگ
                      </button>
                      <button
                        type="button"
                        onClick={() => setVerdictOutcome('adjust')}
                        className={`rounded-xl border px-2.5 py-2 text-xs font-bold ${
                          verdictOutcome === 'adjust'
                            ? 'border-[#1E3B2F] bg-[#1E3B2F] text-[#F4EAD5] dark:border-[#2F6BFF] dark:bg-[#2F6BFF] dark:text-white'
                            : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                        }`}
                      >
                        تعدیل ارقام
                      </button>
                    </div>
                  </div>
                )}

                {selectedType === 'board_primary_post_verdict' && (
                  <>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                        وضعیت پس از رأی بدوی *
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setPrimaryPostVerdictChoice('no_objection')}
                          className={`rounded-xl border px-2.5 py-2 text-xs font-bold ${
                            primaryPostVerdictChoice === 'no_objection'
                              ? 'border-[#1E3B2F] bg-[#1E3B2F] text-[#F4EAD5] dark:border-[#2F6BFF] dark:bg-[#2F6BFF] dark:text-white'
                              : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                          }`}
                        >
                          بدون اعتراض (منتظر قطعی)
                        </button>
                        <button
                          type="button"
                          onClick={() => setPrimaryPostVerdictChoice('objection')}
                          className={`rounded-xl border px-2.5 py-2 text-xs font-bold ${
                            primaryPostVerdictChoice === 'objection'
                              ? 'border-[#1E3B2F] bg-[#1E3B2F] text-[#F4EAD5] dark:border-[#2F6BFF] dark:bg-[#2F6BFF] dark:text-white'
                              : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                          }`}
                        >
                          اعتراض به تجدیدنظر
                        </button>
                      </div>
                    </div>
                    {primaryPostVerdictChoice === 'objection' && (
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                          طرف معترض *
                        </label>
                        <div className="grid grid-cols-2 gap-2">
                          {(['مودی', 'اداره'] as const).map((party) => (
                            <button
                              key={party}
                              type="button"
                              onClick={() => setObjector(party)}
                              className={`rounded-xl border px-2.5 py-2 text-xs font-bold ${
                                objector === party
                                  ? 'border-[#1E3B2F] bg-[#1E3B2F] text-[#F4EAD5] dark:border-[#2F6BFF] dark:bg-[#2F6BFF] dark:text-white'
                                  : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                              }`}
                            >
                              {party}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </>
                )}

                {selectedType === 'supreme_verdict' && (
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                      نتیجهٔ رأی شورای عالی مالیاتی *
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setSupremeOutcome('remand')}
                        className={`rounded-xl border px-2.5 py-2 text-xs font-bold ${
                          supremeOutcome === 'remand'
                            ? 'border-[#1E3B2F] bg-[#1E3B2F] text-[#F4EAD5] dark:border-[#2F6BFF] dark:bg-[#2F6BFF] dark:text-white'
                            : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                        }`}
                      >
                        نقض و ارجاع به هم‌عرض
                      </button>
                      <button
                        type="button"
                        onClick={() => setSupremeOutcome('affirm')}
                        className={`rounded-xl border px-2.5 py-2 text-xs font-bold ${
                          supremeOutcome === 'affirm'
                            ? 'border-[#1E3B2F] bg-[#1E3B2F] text-[#F4EAD5] dark:border-[#2F6BFF] dark:bg-[#2F6BFF] dark:text-white'
                            : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                        }`}
                      >
                        عدم نقض (مختومه)
                      </button>
                    </div>
                  </div>
                )}

                {(selectedType === 'divan_complaint' ||
                  selectedType === 'divan_recomplaint') && (
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                      وضعیت اقامت شاکی (تعیین مهلت قانونی) *
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setResidency('inside')}
                        className={`rounded-xl border px-2.5 py-2 text-xs font-bold ${
                          residency === 'inside'
                            ? 'border-[#1E3B2F] bg-[#1E3B2F] text-[#F4EAD5] dark:border-[#2F6BFF] dark:bg-[#2F6BFF] dark:text-white'
                            : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                        }`}
                      >
                        مقیم داخل (۳ ماه)
                      </button>
                      <button
                        type="button"
                        onClick={() => setResidency('outside')}
                        className={`rounded-xl border px-2.5 py-2 text-xs font-bold ${
                          residency === 'outside'
                            ? 'border-[#1E3B2F] bg-[#1E3B2F] text-[#F4EAD5] dark:border-[#2F6BFF] dark:bg-[#2F6BFF] dark:text-white'
                            : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                        }`}
                      >
                        مقیم خارج (۶ ماه)
                      </button>
                    </div>
                  </div>
                )}

                {selectedType === 'divan_recomplaint' && (
                  <div className="flex items-end">
                    <label className="inline-flex items-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-bold text-slate-800 dark:text-slate-200 cursor-pointer min-h-[38px]">
                      <input
                        type="checkbox"
                        checked={directVerdictRequested}
                        onChange={(e) => setDirectVerdictRequested(e.target.checked)}
                      />
                      <span>درخواست صدور رأی مستقیم از دیوان</span>
                    </label>
                  </div>
                )}

                {selectedType === 'divan_verdict' && (
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                      نتیجهٔ رأی دیوان عدالت اداری *
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setDivanOutcome('remand')}
                        className={`rounded-xl border px-2.5 py-2 text-xs font-bold ${
                          divanOutcome === 'remand'
                            ? 'border-[#1E3B2F] bg-[#1E3B2F] text-[#F4EAD5] dark:border-[#2F6BFF] dark:bg-[#2F6BFF] dark:text-white'
                            : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                        }`}
                      >
                        نقض و ارجاع به هم‌عرض
                      </button>
                      <button
                        type="button"
                        onClick={() => setDivanOutcome('reject')}
                        className={`rounded-xl border px-2.5 py-2 text-xs font-bold ${
                          divanOutcome === 'reject'
                            ? 'border-[#1E3B2F] bg-[#1E3B2F] text-[#F4EAD5] dark:border-[#2F6BFF] dark:bg-[#2F6BFF] dark:text-white'
                            : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                        }`}
                      >
                        رد شکایت (مختومه)
                      </button>
                    </div>
                  </div>
                )}

                {selectedType === 'divan_direct_decision' && (
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                      تصمیم دیوان درباره رأی مستقیم *
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setDirectVerdictAccepted(true)}
                        className={`rounded-xl border px-2.5 py-2 text-xs font-bold ${
                          directVerdictAccepted
                            ? 'border-[#1E3B2F] bg-[#1E3B2F] text-[#F4EAD5] dark:border-[#2F6BFF] dark:bg-[#2F6BFF] dark:text-white'
                            : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                        }`}
                      >
                        پذیرش و ارجاع به کارشناس رسمی
                      </button>
                      <button
                        type="button"
                        onClick={() => setDirectVerdictAccepted(false)}
                        className={`rounded-xl border px-2.5 py-2 text-xs font-bold ${
                          !directVerdictAccepted
                            ? 'border-[#1E3B2F] bg-[#1E3B2F] text-[#F4EAD5] dark:border-[#2F6BFF] dark:bg-[#2F6BFF] dark:text-white'
                            : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                        }`}
                      >
                        رد درخواست (مختومه)
                      </button>
                    </div>
                  </div>
                )}

                {selectedType === 'case_closed' && (
                  <>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                        دلیل مختومه شدن پرونده *
                      </label>
                      <select
                        value={closingReason}
                        onChange={(e) =>
                          setClosingReason(e.target.value as CaseClosingReason)
                        }
                        className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-white min-h-[38px]"
                      >
                        {CASE_CLOSING_REASONS.map((reason) => (
                          <option key={reason} value={reason}>
                            {reason}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                        توضیح تکمیلی ختم پرونده (اختیاری)
                      </label>
                      <input
                        type="text"
                        value={closingReasonNote}
                        onChange={(e) => setClosingReasonNote(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-white min-h-[38px]"
                      />
                    </div>
                  </>
                )}
              </div>

              {/* Supreme Council Preview Note when issuing Final Sheet */}
              {selectedType === 'final_sheet_issued' && finalSheetSupremePreview && (
                <div className="rounded-xl border border-[#1E3B2F]/25 dark:border-[#2F6BFF]/40 bg-[#EDE0C6]/70 dark:bg-[#111B3D]/70 px-3.5 py-2.5 text-xs space-y-1">
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono-num text-[#1E3B2F] dark:text-[#F6F4EE]">
                    <span>
                      مهلت شکایت به شورای عالی ({toPersianDigits(DEADLINE_CONFIG.supremeCouncil.deadlineMonths)} ماه):{' '}
                      <strong>
                        {finalSheetSupremePreview.deadlineDate
                          ? toPersianDigits(finalSheetSupremePreview.deadlineDate)
                          : '—'}
                      </strong>
                    </span>
                    <span>
                      یادآور سیستم ({toPersianDigits(DEADLINE_CONFIG.supremeCouncil.reminderMonths)} ماه):{' '}
                      <strong>
                        {finalSheetSupremePreview.reminderDate
                          ? toPersianDigits(finalSheetSupremePreview.reminderDate)
                          : '—'}
                      </strong>
                    </span>
                  </div>
                  <p className="text-[11px] font-bold text-amber-800 dark:text-amber-300">
                    * {STAGE_LEGAL_NOTES.supremeDeadlineAccountantCheck}
                  </p>
                </div>
              )}

              {/* Versioned Figures Snapshot Editor */}
              {usesFiguresEditor && (
                <div className="rounded-2xl border border-slate-200 dark:border-[#2F6BFF]/35 bg-[#F4EAD5]/65 dark:bg-[#090A10]/65 p-3.5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h4 className="text-xs font-extrabold text-[#1E3B2F] dark:text-[#F6F4EE]">
                        ارقام مالیاتی این رویداد (نسخهٔ جدید)
                      </h4>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        مقادیر پیش‌فرض از آخرین ارقام مؤثر قبلی بارگذاری شده‌اند و نسخهٔ قبلی بازنویسی نمی‌شود.
                      </p>
                    </div>
                    <div className="rounded-xl bg-[#1E3B2F] dark:bg-[#2F6BFF]/25 border border-[#1E3B2F] dark:border-[#2F6BFF]/60 px-3 py-1.5 text-xs">
                      <span className="text-[#F4EAD5]/85 dark:text-[#90AEFF] ml-1.5">
                        بدهی مالیاتی محاسبه‌شده:
                      </span>
                      <strong className="text-[#FAF4E6] dark:text-white tabular-nums">
                        {formatRials(effectiveEventFigures?.taxDebtRials ?? 0)}
                      </strong>
                    </div>
                  </div>

                  {formConfig && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                      {formConfig.fields.map((field) => (
                        <div key={field.key}>
                          <label className="block text-[10px] font-bold text-slate-700 dark:text-slate-300 mb-1 truncate">
                            {field.label}
                          </label>
                          {figuresEditable ? (
                            <FormattedNumberInput
                              value={figuresInputs[field.key]}
                              onChange={(val) =>
                                setFiguresInputs((prev) => ({
                                  ...prev,
                                  [field.key]: val,
                                }))
                              }
                              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs font-mono-num text-left text-slate-900 dark:text-white min-h-[36px]"
                            />
                          ) : (
                            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100/70 dark:bg-slate-900/70 px-2.5 py-1.5 text-xs font-mono-num text-slate-700 dark:text-slate-300 min-h-[36px] flex items-center">
                              {formatRials(
                                Number(figuresInputs[field.key] || 0),
                              )}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Description + Attachment + Submit */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 pt-1">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                    توضیحات این اقدام (اختیاری)
                  </label>
                  <input
                    type="text"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="شرح کوتاه یا شماره دبیرخانه / توضیحات تکمیلی..."
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-white min-h-[38px]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                    پیوست سند این مرحله (PDF یا تصویر — اختیاری)
                  </label>
                  <label className="flex items-center justify-between gap-2 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer hover:border-[#1E3B2F] dark:hover:border-[#2F6BFF] min-h-[38px]">
                    <span className="inline-flex items-center gap-1.5 truncate">
                      {selectedFile ? (
                        <>
                          <Paperclip className="w-3.5 h-3.5 text-[#1E3B2F] dark:text-[#90AEFF] shrink-0" />
                          <span className="truncate font-semibold">
                            {selectedFile.name}
                          </span>
                        </>
                      ) : (
                        <>
                          <Upload className="w-3.5 h-3.5 shrink-0" />
                          <span>انتخاب فایل پیوست...</span>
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
                </div>
              </div>

              {submitError && (
                <div className="rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-3 py-2 text-xs font-bold text-rose-700 dark:text-rose-300">
                  {submitError}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200/80 dark:border-[#2F6BFF]/25">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-xl border border-slate-300 dark:border-slate-700 px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 min-h-[40px]"
                >
                  انصراف
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#FF3EA5] hover:bg-[#E62B8F] text-[#090A10] dark:bg-[#FF7A1A] dark:hover:bg-[#E8690E] dark:text-[#090A10] px-5 py-2 text-xs font-extrabold transition-colors shadow-sm disabled:opacity-60 min-h-[40px]"
                >
                  <FileCheck2 className="w-4 h-4" />
                  <span>
                    {isSubmitting
                      ? 'در حال ثبت...'
                      : `ثبت رویداد (${EVENT_ACTION_CATALOG[selectedType]?.title})`}
                  </span>
                </button>
              </div>
            </section>
          )}
        </div>
      </form>
    </div>
  );
};
