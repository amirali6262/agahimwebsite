import React, {useState} from 'react';
import {
  ArrowLeftRight,
  CalendarCheck2,
  CalendarClock,
  CheckCircle2,
  Copy,
  FileCheck2,
  FileText,
  Gavel,
  Paperclip,
  Scale,
  Sparkles,
  Trash2,
  Upload,
  UserCheck,
  X,
} from 'lucide-react';
import {AttachmentMeta, TaxCase} from '../../types/tax';
import {
  addDaysToJalali,
  formatGroupedDigits,
  formatRials,
  getTodayJalali,
  getTodayJalaliString,
  parseGroupedNumber,
  parseJalaliString,
  toEnglishDigits,
  toPersianDigits,
} from '../../utils/jalali';
import {saveAttachmentBlob} from '../../utils/storage';
import {FormattedNumberInput} from '../common/FormattedNumberInput';
import {JalaliDatePicker} from '../common/JalaliDatePicker';

export type WorkflowPath = 'accept_final' | 'article_238' | 'board_followup';
export type Article238Outcome =
  | 'pending_238'
  | 'agree_new_assessment'
  | 'disagree_final'
  | 'disagree_board';
export type BoardFollowupAction =
  | 'invite'
  | 'expert_order'
  | 'verdict_confirm'
  | 'verdict_adjust';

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
  path: WorkflowPath;
  article238ObjectionDate?: string;
  article238Outcome?: Article238Outcome;
  boardObjectionDate?: string;
  boardAction?: BoardFollowupAction;
  boardInviteNumber?: string;
  boardInviteNotificationDate?: string;
  boardHearingDate?: string;
  boardHearingTime?: string;
  expertOrderNumber?: string;
  expertOrderDate?: string;
  expertName?: string;
  expertDueDate?: string;
  boardVerdictNumber?: string;
  boardVerdictDate?: string;
  boardVerdictDueDate?: string;
  boardNotes?: string;
  finalDocNumber?: string;
  finalIssueDate?: string;
  finalNotificationDate?: string;
  finalDueDate?: string;
  newAssessment?: NewAssessmentPayload;
  uploadedAttachment?: AttachmentMeta;
}

interface CaseWorkflowModalProps {
  businessName: string;
  taxCase: TaxCase;
  onClose: () => void;
  onSubmit: (payload: WorkflowSubmissionPayload) => void;
}

export const CaseWorkflowModal: React.FC<CaseWorkflowModalProps> = ({
  businessName,
  taxCase,
  onClose,
  onSubmit,
}) => {
  const today = getTodayJalali();
  const todayStr = getTodayJalaliString();
  const defaultDue = addDaysToJalali(today.jy, today.jm, today.jd, 30);
  const defaultHearingDue = addDaysToJalali(today.jy, today.jm, today.jd, 15);

  const isBoardWorkflowStatus =
    taxCase.workflowStatus === 'عدم توافق - ثبت اعتراض به هیأت' ||
    taxCase.workflowStatus === 'ابلاغ دعوت به هیات بدوی' ||
    taxCase.workflowStatus === 'ابلاغ رای هیات - اجرای قرار کارشناسی' ||
    taxCase.workflowStatus === 'رای هیات بدوی - تایید عینی برگ تشخیص';

  const initialPath: WorkflowPath = isBoardWorkflowStatus
    ? 'board_followup'
    : taxCase.workflowStatus === 'اعتراض ماده ۲۳۸ ق.م.م' ||
        taxCase.workflowStatus === 'توافق ممیز کل - صدور برگ تشخیص جدید' ||
        taxCase.workflowStatus === 'عدم توافق - صدور برگ قطعی'
      ? 'article_238'
      : 'accept_final';

  const initialOutcome: Article238Outcome =
    taxCase.workflowStatus === 'توافق ممیز کل - صدور برگ تشخیص جدید'
      ? 'agree_new_assessment'
      : taxCase.workflowStatus === 'عدم توافق - صدور برگ قطعی'
        ? 'disagree_final'
        : taxCase.workflowStatus === 'عدم توافق - ثبت اعتراض به هیأت'
          ? 'disagree_board'
          : 'pending_238';

  type BoardPhase = 'invite' | 'verdict';
  type BoardVerdictChoice =
    | 'expert_order'
    | 'verdict_confirm'
    | 'verdict_adjust';

  const hasBoardInviteRecorded =
    taxCase.workflowStatus === 'ابلاغ دعوت به هیات بدوی' ||
    taxCase.workflowStatus === 'ابلاغ رای هیات - اجرای قرار کارشناسی' ||
    taxCase.workflowStatus === 'رای هیات بدوی - تایید عینی برگ تشخیص' ||
    taxCase.workflowStatus === 'رای هیات بدوی - تعدیل برگ تشخیص' ||
    Boolean(taxCase.boardInviteNumber);

  const initialBoardPhase: BoardPhase = hasBoardInviteRecorded
    ? 'verdict'
    : 'invite';

  const initialBoardVerdictChoice: BoardVerdictChoice =
    taxCase.workflowStatus === 'رای هیات بدوی - تعدیل برگ تشخیص'
      ? 'verdict_adjust'
      : taxCase.workflowStatus === 'ابلاغ رای هیات - اجرای قرار کارشناسی' ||
          taxCase.workflowStatus === 'رای هیات بدوی - تایید عینی برگ تشخیص'
        ? 'verdict_confirm'
        : 'expert_order';

  const [path, setPath] = useState<WorkflowPath>(initialPath);
  const [article238Date, setArticle238Date] = useState(
    taxCase.article238ObjectionDate || todayStr,
  );
  const [outcome, setOutcome] = useState<Article238Outcome>(initialOutcome);
  const [boardDate, setBoardDate] = useState(
    taxCase.boardObjectionDate || todayStr,
  );

  // Primary Tax Board (هیات بدوی) sequential phases: Step 1 (Invite) -> Step 2 (Verdict Options)
  const [boardPhase, setBoardPhase] = useState<BoardPhase>(initialBoardPhase);
  const [boardVerdictChoice, setBoardVerdictChoice] =
    useState<BoardVerdictChoice>(initialBoardVerdictChoice);
  const [boardInviteNumber, setBoardInviteNumber] = useState(
    taxCase.boardInviteNumber || '',
  );
  const [boardInviteNotificationDate, setBoardInviteNotificationDate] =
    useState(taxCase.boardInviteNotificationDate || todayStr);
  const [boardHearingDate, setBoardHearingDate] = useState(
    taxCase.boardHearingDate || defaultHearingDue,
  );
  const [boardHearingTime, setBoardHearingTime] = useState(
    taxCase.boardHearingTime || '',
  );

  const [expertOrderNumber, setExpertOrderNumber] = useState(
    taxCase.expertOrderNumber || '',
  );
  const [expertOrderDate, setExpertOrderDate] = useState(
    taxCase.expertOrderDate || todayStr,
  );
  const [expertName, setExpertName] = useState(taxCase.expertName || '');
  const [expertDueDate, setExpertDueDate] = useState(
    taxCase.dueDate || defaultHearingDue,
  );

  const [boardVerdictNumber, setBoardVerdictNumber] = useState(
    taxCase.boardVerdictNumber || '',
  );
  const [boardVerdictDate, setBoardVerdictDate] = useState(
    taxCase.boardVerdictDate || todayStr,
  );
  const [boardVerdictDueDate, setBoardVerdictDueDate] = useState(defaultDue);
  const [boardNotes, setBoardNotes] = useState('');

  // Final document metadata when transferring directly to برگ قطعی
  const [finalDocNumber, setFinalDocNumber] = useState(
    taxCase.documentNumber ? `${taxCase.documentNumber}-قطعی` : '',
  );
  const [finalIssueDate, setFinalIssueDate] = useState(todayStr);
  const [finalNotificationDate, setFinalNotificationDate] = useState(todayStr);
  const [finalDueDate, setFinalDueDate] = useState(defaultDue);

  // New agreed برگ تشخیص metadata & numeric figures (Model 1: توافق با ممیز کل)
  const [newDocNumber, setNewDocNumber] = useState(
    taxCase.documentNumber ? `${taxCase.documentNumber}-توافقی` : '',
  );
  const [newIssueDate, setNewIssueDate] = useState(todayStr);
  const [newNotificationDate, setNewNotificationDate] = useState(todayStr);
  const [newDueDate, setNewDueDate] = useState(defaultDue);
  const [newNotes, setNewNotes] = useState('');

  const handleNewNotificationDateChange = (nextDate: string) => {
    setNewNotificationDate(nextDate);
    const parsed = parseJalaliString(nextDate);
    if (parsed) {
      setNewDueDate(addDaysToJalali(parsed.jy, parsed.jm, parsed.jd, 30));
    }
  };

  const handleFinalNotificationDateChange = (nextDate: string) => {
    setFinalNotificationDate(nextDate);
    const parsed = parseJalaliString(nextDate);
    if (parsed) {
      setFinalDueDate(addDaysToJalali(parsed.jy, parsed.jm, parsed.jd, 30));
    }
  };

  const handleBoardVerdictDateChange = (nextDate: string) => {
    setBoardVerdictDate(nextDate);
    const parsed = parseJalaliString(nextDate);
    if (parsed) {
      const plus30 = addDaysToJalali(parsed.jy, parsed.jm, parsed.jd, 30);
      setBoardVerdictDueDate(plus30);
      setNewDueDate(plus30);
    }
  };

  const [taxableIncomeInput, setTaxableIncomeInput] = useState('');
  const [article105IncentiveInput, setArticle105IncentiveInput] = useState('');
  const [assessedTaxInput, setAssessedTaxInput] = useState('');
  const [taxPenaltiesInput, setTaxPenaltiesInput] = useState('');
  const [taxExemptionInput, setTaxExemptionInput] = useState('');
  const [paidTaxInput, setPaidTaxInput] = useState('');
  const [goodComplianceRewardInput, setGoodComplianceRewardInput] = useState('');
  const [taxDebtInput, setTaxDebtInput] = useState('');
  const [taxDebtManualOverride, setTaxDebtManualOverride] = useState(false);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [error, setError] = useState('');

  const handleWorkflowFileChange = (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 15 * 1024 * 1024) {
      setError('حجم فایل پیوست نباید بیشتر از ۱۵ مگابایت باشد.');
      return;
    }
    setError('');
    setSelectedFile(file);
  };

  const persistStageAttachment = async (
    stageLabel: string,
  ): Promise<AttachmentMeta | undefined> => {
    if (!selectedFile) return undefined;
    const attachmentId = `att_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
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

  const computeTaxDebtDigits = (vals: {
    assessed: string;
    penalties: string;
    exemption: string;
    paid: string;
    reward: string;
  }) => {
    const hasAnyComponent = Boolean(
      vals.assessed ||
        vals.penalties ||
        vals.exemption ||
        vals.paid ||
        vals.reward,
    );
    if (!hasAnyComponent) return '';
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

  const calculatedTaxDebtPreview = computeTaxDebtDigits({
    assessed: assessedTaxInput,
    penalties: taxPenaltiesInput,
    exemption: taxExemptionInput,
    paid: paidTaxInput,
    reward: goodComplianceRewardInput,
  });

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

    if (!hasAnyNewFigure) {
      return null;
    }

    return {
      documentNumber: toEnglishDigits(newDocNumber).trim(),
      issueDate:
        path === 'board_followup' ? boardVerdictDate : newIssueDate,
      notificationDate:
        path === 'board_followup' ? boardVerdictDate : newNotificationDate,
      dueDate: newDueDate,
      amountRials: parsedDebt ?? parsedAssessed ?? 0,
      taxableIncomeRials: parsedIncome,
      article105IncentiveRials: parsedIncentive,
      assessedTaxRials: parsedAssessed,
      taxPenaltiesRials: parsedPenalties,
      taxExemptionRials: parsedExemption,
      paidTaxRials: parsedPaid,
      goodComplianceRewardRials: parsedReward,
      taxDebtRials: parsedDebt,
      notes: newNotes.trim(),
    };
  };

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setError('');

    if (path === 'accept_final') {
      if (
        !parseJalaliString(finalIssueDate) ||
        !parseJalaliString(finalNotificationDate) ||
        !parseJalaliString(finalDueDate)
      ) {
        setError('لطفاً تاریخ‌های برگ قطعی را به‌صورت معتبر وارد نمایید.');
        return;
      }
      setIsSubmitting(true);
      try {
        const uploadedAttachment = await persistStageAttachment(
          'برگ قطعی صادره (قبول برگ تشخیص)',
        );
        onSubmit({
          path: 'accept_final',
          finalDocNumber: toEnglishDigits(finalDocNumber).trim(),
          finalIssueDate,
          finalNotificationDate,
          finalDueDate,
          uploadedAttachment,
        });
      } catch {
        setError('ذخیره‌سازی فایل پیوست با خطا مواجه شد.');
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    if (path === 'board_followup') {
      if (!parseJalaliString(boardDate)) {
        setError('تاریخ ثبت اعتراض به هیأت باید به‌صورت معتبر انتخاب شود.');
        return;
      }

      if (boardPhase === 'invite') {
        if (!toEnglishDigits(boardInviteNumber).trim()) {
          setError('لطفاً شماره ابلاغ دعوت‌نامه هیأت بدوی را وارد کنید.');
          return;
        }
        if (
          !parseJalaliString(boardInviteNotificationDate) ||
          !parseJalaliString(boardHearingDate)
        ) {
          setError(
            'لطفاً تاریخ ابلاغ دعوت‌نامه و تاریخ رسیدگی هیأت را به‌صورت معتبر انتخاب کنید.',
          );
          return;
        }
        const normalizedTime = toEnglishDigits(boardHearingTime).trim();
        if (!normalizedTime) {
          setError('لطفاً ساعت رسیدگی جلسه هیأت بدوی را وارد نمایید.');
          return;
        }
        setIsSubmitting(true);
        try {
          const uploadedAttachment = await persistStageAttachment(
            'ابلاغ دعوت به هیات بدوی',
          );
          onSubmit({
            path: 'board_followup',
            boardObjectionDate: boardDate,
            boardAction: 'invite',
            boardInviteNumber: toEnglishDigits(boardInviteNumber).trim(),
            boardInviteNotificationDate,
            boardHearingDate,
            boardHearingTime: normalizedTime,
            boardNotes: boardNotes.trim(),
            uploadedAttachment,
          });
        } catch {
          setError('ذخیره‌سازی فایل پیوست با خطا مواجه شد.');
        } finally {
          setIsSubmitting(false);
        }
        return;
      }

      if (boardVerdictChoice === 'expert_order') {
        if (!toEnglishDigits(expertOrderNumber).trim()) {
          setError('لطفاً شماره ابلاغ قرار کارشناسی را وارد کنید.');
          return;
        }
        if (!parseJalaliString(expertOrderDate)) {
          setError(
            'لطفاً تاریخ ابلاغ قرار کارشناسی را به‌صورت معتبر انتخاب کنید.',
          );
          return;
        }
        if (!expertName.trim()) {
          setError('لطفاً نام کارشناس را وارد نمایید.');
          return;
        }
        if (!parseJalaliString(expertDueDate)) {
          setError(
            'لطفاً مهلت پیگیری قرار کارشناسی را به‌صورت معتبر انتخاب کنید.',
          );
          return;
        }
        setIsSubmitting(true);
        try {
          const uploadedAttachment = await persistStageAttachment(
            'ابلاغ رای هیات - اجرای قرار کارشناسی',
          );
          onSubmit({
            path: 'board_followup',
            boardObjectionDate: boardDate,
            boardAction: 'expert_order',
            expertOrderNumber: toEnglishDigits(expertOrderNumber).trim(),
            expertOrderDate,
            expertName: expertName.trim(),
            expertDueDate,
            boardNotes: boardNotes.trim(),
            uploadedAttachment,
          });
        } catch {
          setError('ذخیره‌سازی فایل پیوست با خطا مواجه شد.');
        } finally {
          setIsSubmitting(false);
        }
        return;
      }

      if (boardVerdictChoice === 'verdict_confirm') {
        if (!toEnglishDigits(boardVerdictNumber).trim()) {
          setError('لطفاً شماره رای هیأت بدوی را وارد کنید.');
          return;
        }
        if (
          !parseJalaliString(boardVerdictDate) ||
          !parseJalaliString(boardVerdictDueDate)
        ) {
          setError(
            'لطفاً تاریخ ابلاغ رای هیأت و مهلت اقدام را به‌صورت معتبر انتخاب کنید.',
          );
          return;
        }
        setIsSubmitting(true);
        try {
          const uploadedAttachment = await persistStageAttachment(
            'رای هیات بدوی - تایید عینی برگ تشخیص',
          );
          onSubmit({
            path: 'board_followup',
            boardObjectionDate: boardDate,
            boardAction: 'verdict_confirm',
            boardVerdictNumber: toEnglishDigits(boardVerdictNumber).trim(),
            boardVerdictDate,
            boardVerdictDueDate,
            boardNotes: boardNotes.trim(),
            uploadedAttachment,
          });
        } catch {
          setError('ذخیره‌سازی فایل پیوست با خطا مواجه شد.');
        } finally {
          setIsSubmitting(false);
        }
        return;
      }

      // boardVerdictChoice === 'verdict_adjust'
      if (!toEnglishDigits(boardVerdictNumber).trim()) {
        setError('لطفاً شماره رای هیأت بدوی را وارد کنید.');
        return;
      }
      if (
        !parseJalaliString(boardVerdictDate) ||
        !parseJalaliString(newDueDate)
      ) {
        setError(
          'لطفاً تاریخ ابلاغ رای هیأت و آخرین مهلت اقدام را به‌صورت معتبر انتخاب کنید.',
        );
        return;
      }
      const adjusted = buildAdjustedAssessmentPayload();
      if (!adjusted) {
        setError(
          'در حالت تعدیل برگ تشخیص، لطفاً حداقل یکی از ارقام جدید تعدیل‌شده را وارد کنید.',
        );
        return;
      }
      setIsSubmitting(true);
      try {
        const uploadedAttachment = await persistStageAttachment(
          'برگ تشخیص تعدیل‌شده (رای هیات بدوی)',
        );
        onSubmit({
          path: 'board_followup',
          boardObjectionDate: boardDate,
          boardAction: 'verdict_adjust',
          boardVerdictNumber: toEnglishDigits(boardVerdictNumber).trim(),
          boardVerdictDate,
          newAssessment: adjusted,
          uploadedAttachment,
        });
      } catch {
        setError('ذخیره‌سازی فایل پیوست با خطا مواجه شد.');
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    if (!parseJalaliString(article238Date)) {
      setError('تاریخ اعتراض ماده ۲۳۸ ق.م.م باید به‌صورت معتبر انتخاب شود.');
      return;
    }

    if (outcome === 'agree_new_assessment') {
      if (
        !parseJalaliString(newIssueDate) ||
        !parseJalaliString(newNotificationDate) ||
        !parseJalaliString(newDueDate)
      ) {
        setError(
          'لطفاً تاریخ‌های صدور، ابلاغ و آخرین مهلت برگ تشخیص جدید را به‌صورت معتبر انتخاب کنید.',
        );
        return;
      }

      const adjusted = buildAdjustedAssessmentPayload();
      if (!adjusted) {
        setError(
          'لطفاً حداقل یکی از ارقام جدید برگ تشخیص (مانند درآمد مشمول مالیات، مالیات متعلق یا بدهی مالیاتی) را وارد کنید.',
        );
        return;
      }

      setIsSubmitting(true);
      try {
        const uploadedAttachment = await persistStageAttachment(
          'توافق ممیز کل - برگ تشخیص جدید',
        );
        onSubmit({
          path: 'article_238',
          article238ObjectionDate: article238Date,
          article238Outcome: 'agree_new_assessment',
          newAssessment: adjusted,
          uploadedAttachment,
        });
      } catch {
        setError('ذخیره‌سازی فایل پیوست با خطا مواجه شد.');
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    if (outcome === 'disagree_final') {
      if (
        !parseJalaliString(finalIssueDate) ||
        !parseJalaliString(finalNotificationDate) ||
        !parseJalaliString(finalDueDate)
      ) {
        setError('لطفاً تاریخ‌های برگ قطعی را به‌صورت معتبر وارد نمایید.');
        return;
      }
    }

    if (outcome === 'disagree_board' && !parseJalaliString(boardDate)) {
      setError('تاریخ ثبت اعتراض به هیأت باید به‌صورت معتبر انتخاب شود.');
      return;
    }

    setIsSubmitting(true);
    try {
      const stageName =
        outcome === 'disagree_final'
          ? 'برگ قطعی صادره (عدم توافق ماده ۲۳۸)'
          : outcome === 'disagree_board'
            ? 'عدم توافق - ثبت اعتراض به هیأت'
            : 'اعتراض ماده ۲۳۸ ق.م.م';
      const uploadedAttachment = await persistStageAttachment(stageName);
      onSubmit({
        path: 'article_238',
        article238ObjectionDate: article238Date,
        article238Outcome: outcome,
        boardObjectionDate: outcome === 'disagree_board' ? boardDate : undefined,
        finalDocNumber:
          outcome === 'disagree_final'
            ? toEnglishDigits(finalDocNumber).trim()
            : undefined,
        finalIssueDate:
          outcome === 'disagree_final' ? finalIssueDate : undefined,
        finalNotificationDate:
          outcome === 'disagree_final' ? finalNotificationDate : undefined,
        finalDueDate: outcome === 'disagree_final' ? finalDueDate : undefined,
        uploadedAttachment,
      });
    } catch {
      setError('ذخیره‌سازی فایل پیوست با خطا مواجه شد.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const showFinalSheetInputs =
    path === 'accept_final' ||
    (path === 'article_238' && outcome === 'disagree_final');
  const showAdjustedAssessmentCockpit =
    (path === 'article_238' && outcome === 'agree_new_assessment') ||
    (path === 'board_followup' &&
      boardPhase === 'verdict' &&
      boardVerdictChoice === 'verdict_adjust');

  const prevDebt = taxCase.taxDebtRials ?? taxCase.amountRials;
  const newDebtNum = parseGroupedNumber(taxDebtInput);
  const debtDelta =
    newDebtNum !== undefined ? newDebtNum - prevDebt : undefined;

  const renderStageAttachmentBar = (label: string, compactSlot = false) => (
    <div
      className={`rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/75 dark:bg-slate-950/60 flex items-center justify-between gap-2 ${
        compactSlot ? 'px-2 py-1.5 min-h-[36px]' : 'px-3 py-1.5 min-h-[40px]'
      }`}
    >
      <div className="flex items-center gap-1.5 min-w-0">
        <Paperclip className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400 shrink-0" />
        <span className="text-[11px] font-bold text-slate-700 dark:text-slate-200 truncate">
          {label}
        </span>
        {!compactSlot && (
          <span className="hidden sm:inline text-[10px] text-slate-500 dark:text-slate-400 shrink-0">
            (اختیاری · تصویر، PDF یا Word تا ۱۵ مگابایت)
          </span>
        )}
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        {selectedFile ? (
          <>
            <span
              className="text-[11px] font-semibold text-teal-700 dark:text-teal-400 max-w-[140px] sm:max-w-[200px] truncate"
              dir="ltr"
            >
              {selectedFile.name}
            </span>
            <button
              type="button"
              onClick={() => setSelectedFile(null)}
              className="p-1 rounded-lg text-rose-600 hover:bg-rose-100 dark:hover:bg-rose-950/40"
              aria-label="حذف فایل پیوست مرحله"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </>
        ) : (
          <label className="cursor-pointer inline-flex items-center gap-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 hover:border-teal-600 px-2.5 py-1 text-[11px] font-bold text-slate-800 dark:text-slate-200 transition-colors whitespace-nowrap">
            <Upload className="w-3 h-3 text-teal-700 dark:text-teal-400" />
            <span>{compactSlot ? 'بارگذاری سند' : 'انتخاب فایل / اسکن سند'}</span>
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

  return (
    <div
      className="fixed inset-0 z-50 w-screen h-dvh bg-slate-100/95 dark:bg-slate-950 flex flex-col overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-label="فرم تعیین وضعیت برگ تشخیص"
    >
      {/* Full-Width Ultra-Compact Header (42px) */}
      <header className="shrink-0 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-3 sm:px-5 lg:px-6 h-10 sm:h-11 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-7 h-7 rounded-lg bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 flex items-center justify-center shrink-0">
            <ArrowLeftRight className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" />
          </div>
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0 min-w-0">
            <h2 className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white truncate">
              تعیین وضعیت و پیگیری قانونی برگ تشخیص
            </h2>
            <span className="hidden sm:inline text-slate-300 dark:text-slate-700">
              |
            </span>
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate">
              {businessName} ·{' '}
              <span className="font-semibold text-teal-700 dark:text-teal-400">
                سال مالی {toPersianDigits(taxCase.fiscalYear)} · {taxCase.taxType}
              </span>
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 h-7 shrink-0"
          aria-label="بستن فرم تعیین وضعیت"
        >
          <X className="w-3.5 h-3.5" />
          <span>بستن</span>
        </button>
      </header>

      {/* Single-Page, Single-Tab Full-Width Cockpit Workspace */}
      <form
        id="full-screen-workflow-form"
        onSubmit={handleConfirm}
        className="flex-1 overflow-y-auto overflow-x-hidden flex flex-col"
      >
        <div className="w-full flex-1 px-3 sm:px-5 lg:px-6 py-1.5 sm:py-2 flex flex-col gap-1.5 min-h-0">
          {error && (
            <div className="shrink-0 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 px-3 py-1.5 text-xs font-semibold text-rose-700 dark:text-rose-300">
              {error}
            </div>
          )}

          {/* TOP BAND: Source Baseline Snapshot (5 cols) + Primary Decision (7 cols) */}
          <div className="shrink-0 grid grid-cols-1 lg:grid-cols-12 gap-2 items-stretch">
            {/* Baseline Source Assessment Summary */}
            <section className="lg:col-span-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-3 py-2 flex flex-col justify-between gap-1.5 min-w-0">
              <div className="flex flex-wrap items-center justify-between gap-1.5 pb-1 border-b border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-1.5 min-w-0">
                  <FileText className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400 shrink-0" />
                  <h3 className="text-[11px] sm:text-xs font-extrabold text-slate-900 dark:text-white truncate">
                    برگ تشخیص مبدا
                  </h3>
                  <span className="text-[10px] text-slate-500 dark:text-slate-400 font-mono-num truncate">
                    (شماره:{' '}
                    {taxCase.documentNumber
                      ? toPersianDigits(taxCase.documentNumber)
                      : '—'}
                    {' · '}ابلاغ: {toPersianDigits(taxCase.notificationDate)})
                  </span>
                </div>
                <span className="inline-flex items-center rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2 py-0.5 text-[10px] font-semibold text-slate-700 dark:text-slate-300 shrink-0">
                  {taxCase.workflowStatus || 'برگ تشخیص اولیه'}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-[11px]">
                <div className="rounded-xl bg-slate-50 dark:bg-slate-950/70 px-2 py-1 border border-slate-100 dark:border-slate-800 min-w-0">
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                    درآمد مشمول
                  </p>
                  <p className="font-bold text-slate-900 dark:text-white tabular-nums truncate">
                    {taxCase.taxableIncomeRials !== undefined
                      ? formatRials(taxCase.taxableIncomeRials)
                      : '—'}
                  </p>
                </div>
                <div className="rounded-xl bg-slate-50 dark:bg-slate-950/70 px-2 py-1 border border-slate-100 dark:border-slate-800 min-w-0">
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                    مالیات متعلق
                  </p>
                  <p className="font-bold text-slate-900 dark:text-white tabular-nums truncate">
                    {taxCase.assessedTaxRials !== undefined
                      ? formatRials(taxCase.assessedTaxRials)
                      : '—'}
                  </p>
                </div>
                <div className="rounded-xl bg-slate-50 dark:bg-slate-950/70 px-2 py-1 border border-slate-100 dark:border-slate-800 min-w-0">
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                    جرائم مالیاتی
                  </p>
                  <p className="font-bold text-slate-900 dark:text-white tabular-nums truncate">
                    {taxCase.taxPenaltiesRials !== undefined
                      ? formatRials(taxCase.taxPenaltiesRials)
                      : '—'}
                  </p>
                </div>
                <div className="rounded-xl bg-teal-50/75 dark:bg-teal-950/35 px-2 py-1 border border-teal-200 dark:border-teal-900 min-w-0">
                  <p className="text-[10px] text-teal-800 dark:text-teal-300 font-semibold truncate">
                    بدهی فعلی
                  </p>
                  <p className="font-extrabold text-teal-900 dark:text-teal-300 tabular-nums truncate">
                    {formatRials(prevDebt)}
                  </p>
                </div>
              </div>
            </section>

            {/* Step 1: Primary Decision */}
            <section className="lg:col-span-7 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-3 py-2 flex flex-col justify-between gap-1.5 min-w-0">
              <div className="flex items-center justify-between gap-2 pb-1 border-b border-slate-100 dark:border-slate-800">
                <h3 className="text-[11px] sm:text-xs font-extrabold text-slate-900 dark:text-white truncate">
                  ۱. انتخاب تصمیم مودی نسبت به برگ تشخیص
                </h3>
                <span className="text-[10px] font-mono-num text-slate-500 dark:text-slate-400 shrink-0">
                  صدور: {toPersianDigits(taxCase.issueDate)} · مهلت:{' '}
                  {toPersianDigits(taxCase.dueDate)}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5 flex-1">
                <button
                  type="button"
                  onClick={() => setPath('accept_final')}
                  className={`text-right rounded-xl border px-2 py-1.5 transition-all flex items-center gap-2 min-w-0 ${
                    path === 'accept_final'
                      ? 'border-teal-600 bg-teal-50/75 dark:bg-teal-950/35 ring-2 ring-teal-600/20'
                      : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <div
                    className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                      path === 'accept_final'
                        ? 'bg-teal-600 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11px] font-extrabold text-slate-900 dark:text-white truncate">
                      قبول و برگ قطعی
                    </p>
                    <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                      انتقال مستقیم به برگ قطعی
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setPath('article_238')}
                  className={`text-right rounded-xl border px-2 py-1.5 transition-all flex items-center gap-2 min-w-0 ${
                    path === 'article_238'
                      ? 'border-amber-500 bg-amber-50/75 dark:bg-amber-950/25 ring-2 ring-amber-500/20'
                      : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <div
                    className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                      path === 'article_238'
                        ? 'bg-amber-500 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                    }`}
                  >
                    <Scale className="w-3.5 h-3.5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11px] font-extrabold text-slate-900 dark:text-white truncate">
                      اعتراض ماده ۲۳۸
                    </p>
                    <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                      ممیز کل یا ارجاع به هیأت
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setPath('board_followup')}
                  className={`text-right rounded-xl border px-2 py-1.5 transition-all flex items-center gap-2 min-w-0 ${
                    path === 'board_followup'
                      ? 'border-rose-600 bg-rose-50/75 dark:bg-rose-950/30 ring-2 ring-rose-600/20'
                      : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <div
                    className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                      path === 'board_followup'
                        ? 'bg-rose-600 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                    }`}
                  >
                    <Gavel className="w-3.5 h-3.5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11px] font-extrabold text-slate-900 dark:text-white truncate">
                      رسیدگی در هیأت بدوی
                    </p>
                    <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                      دعوت‌نامه، قرار کارشناسی یا رای
                    </p>
                  </div>
                </button>
              </div>
            </section>
          </div>

          {/* MIDDLE BAND (Article 238 Date + 4 Outcomes in One Single Horizontal Row) */}
          {path === 'article_238' && (
            <section className="shrink-0 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-3 py-2 space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-1 border-b border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-1.5 min-w-0">
                  <Scale className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                  <h3 className="text-[11px] sm:text-xs font-extrabold text-slate-900 dark:text-white truncate">
                    ۲. تاریخ اعتراض و نتیجه رسیدگی ماده ۲۳۸ ق.م.م
                  </h3>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <label className="text-[11px] font-bold text-slate-700 dark:text-slate-300 whitespace-nowrap">
                    تاریخ اعتراض ماده ۲۳۸ <span className="text-rose-600">*</span>
                  </label>
                  <div className="w-40 sm:w-44">
                    <JalaliDatePicker
                      compact
                      popoverAlign="left"
                      value={article238Date}
                      onChange={setArticle238Date}
                      ariaLabel="تاریخ اعتراض ماده ۲۳۸"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                <label
                  className={`cursor-pointer rounded-xl border px-2.5 py-1.5 flex items-center gap-2 transition-all ${
                    outcome === 'pending_238'
                      ? 'border-amber-500 bg-amber-50/70 dark:bg-amber-950/25 ring-2 ring-amber-500/15'
                      : 'border-slate-200 dark:border-slate-800 hover:border-slate-300'
                  }`}
                >
                  <input
                    type="radio"
                    name="article238Outcome"
                    checked={outcome === 'pending_238'}
                    onChange={() => setOutcome('pending_238')}
                    className="accent-amber-600 shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="text-[11px] font-extrabold text-slate-900 dark:text-white truncate">
                      در انتظار جلسه ماده ۲۳۸
                    </p>
                    <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                      ثبت اعتراض و تعیین نتیجه در آینده
                    </p>
                  </div>
                </label>

                <label
                  className={`cursor-pointer rounded-xl border px-2.5 py-1.5 flex items-center gap-2 transition-all ${
                    outcome === 'agree_new_assessment'
                      ? 'border-teal-600 bg-teal-50/75 dark:bg-teal-950/30 ring-2 ring-teal-600/15'
                      : 'border-slate-200 dark:border-slate-800 hover:border-slate-300'
                  }`}
                >
                  <input
                    type="radio"
                    name="article238Outcome"
                    checked={outcome === 'agree_new_assessment'}
                    onChange={() => setOutcome('agree_new_assessment')}
                    className="accent-teal-600 shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="text-[11px] font-extrabold text-slate-900 dark:text-white truncate">
                      ۱. توافق و برگ تشخیص جدید
                    </p>
                    <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                      ثبت ارقام جدید با حفظ سوابق قبلی
                    </p>
                  </div>
                </label>

                <label
                  className={`cursor-pointer rounded-xl border px-2.5 py-1.5 flex items-center gap-2 transition-all ${
                    outcome === 'disagree_final'
                      ? 'border-teal-600 bg-teal-50/75 dark:bg-teal-950/30 ring-2 ring-teal-600/15'
                      : 'border-slate-200 dark:border-slate-800 hover:border-slate-300'
                  }`}
                >
                  <input
                    type="radio"
                    name="article238Outcome"
                    checked={outcome === 'disagree_final'}
                    onChange={() => setOutcome('disagree_final')}
                    className="accent-teal-600 shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="text-[11px] font-extrabold text-slate-900 dark:text-white truncate">
                      ۲. عدم توافق و صدور برگ قطعی
                    </p>
                    <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                      عدم ثبت اعتراض و ارجاع عینی به قطعی
                    </p>
                  </div>
                </label>

                <label
                  className={`cursor-pointer rounded-xl border px-2.5 py-1.5 flex items-center gap-2 transition-all ${
                    outcome === 'disagree_board'
                      ? 'border-rose-500 bg-rose-50/70 dark:bg-rose-950/25 ring-2 ring-rose-500/15'
                      : 'border-slate-200 dark:border-slate-800 hover:border-slate-300'
                  }`}
                >
                  <input
                    type="radio"
                    name="article238Outcome"
                    checked={outcome === 'disagree_board'}
                    onChange={() => setOutcome('disagree_board')}
                    className="accent-rose-600 shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="text-[11px] font-extrabold text-slate-900 dark:text-white flex items-center gap-1 truncate">
                      <span className="truncate">۳. ارجاع اعتراض به هیأت</span>
                      <Gavel className="w-3 h-3 text-rose-500 shrink-0" />
                    </p>
                    <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                      عدم توافق و ثبت اعتراض به هیأت
                    </p>
                  </div>
                </label>
              </div>
            </section>
          )}

          {/* MIDDLE BAND (Sequential Board Stages: Phase 1 Invite -> Phase 2 Verdict Options) */}
          {path === 'board_followup' && (
            <section className="shrink-0 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-3 py-2 space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-1 border-b border-slate-100 dark:border-slate-800">
                <div className="flex flex-wrap items-center gap-2 min-w-0">
                  <Gavel className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400 shrink-0" />
                  <h3 className="text-[11px] sm:text-xs font-extrabold text-slate-900 dark:text-white truncate">
                    ۲. فرآیند رسیدگی هیأت حل اختلاف بدوی:
                  </h3>

                  {/* 2-Step Sequential Stepper (Invite first, then Verdict choices) */}
                  <div className="inline-flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-950 p-0.5 border border-slate-200 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={() => setBoardPhase('invite')}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors whitespace-nowrap ${
                        boardPhase === 'invite'
                          ? 'bg-amber-500 text-white shadow-sm'
                          : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      مرحله ۱: ابلاغ دعوت به هیات بدوی
                    </button>
                    <span
                      aria-hidden="true"
                      className="text-slate-400 dark:text-slate-600 text-xs px-0.5"
                    >
                      ←
                    </span>
                    <button
                      type="button"
                      onClick={() => setBoardPhase('verdict')}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors whitespace-nowrap ${
                        boardPhase === 'verdict'
                          ? 'bg-rose-600 text-white shadow-sm'
                          : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      مرحله ۲: ابلاغ رای هیأت بدوی
                    </button>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <label className="text-[11px] font-bold text-slate-700 dark:text-slate-300 whitespace-nowrap">
                    تاریخ ثبت اعتراض به هیأت <span className="text-rose-600">*</span>
                  </label>
                  <div className="w-40 sm:w-44">
                    <JalaliDatePicker
                      compact
                      popoverAlign="left"
                      value={boardDate}
                      onChange={setBoardDate}
                      ariaLabel="تاریخ ثبت اعتراض به هیأت"
                    />
                  </div>
                </div>
              </div>

              {boardPhase === 'invite' ? (
                <div className="rounded-xl border border-amber-200/80 dark:border-amber-900/60 bg-amber-50/50 dark:bg-amber-950/20 px-3 py-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <p className="text-slate-700 dark:text-slate-300">
                    <span className="font-extrabold text-amber-800 dark:text-amber-300">
                      گام نخست:
                    </span>{' '}
                    ابتدا دعوت‌نامه هیأت بدوی (شماره و تاریخ ابلاغ، تاریخ و ساعت رسیدگی) را ثبت کنید. گزینه‌های قرار کارشناسی و رای هیأت در مرحله دوم در دسترس هستند.
                  </p>
                  <button
                    type="button"
                    onClick={() => setBoardPhase('verdict')}
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-200 dark:border-rose-800 bg-white dark:bg-slate-900 px-2.5 py-1 text-[11px] font-bold text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors shrink-0"
                  >
                    <span>رفتن به مرحله دوم (ثبت رای هیأت) ←</span>
                  </button>
                </div>
              ) : (
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                    <span>
                      {(taxCase.boardInviteNumber || boardInviteNumber) ? (
                        <>
                          دعوت‌نامه ثبت‌شده:{' '}
                          <span className="font-mono-num font-bold text-slate-700 dark:text-slate-200">
                            شماره {toPersianDigits(boardInviteNumber || taxCase.boardInviteNumber || '—')}
                            {boardHearingDate
                              ? ` · رسیدگی ${toPersianDigits(boardHearingDate)}`
                              : ''}
                            {boardHearingTime
                              ? ` ساعت ${toPersianDigits(boardHearingTime)}`
                              : ''}
                          </span>
                        </>
                      ) : (
                        'پس از ابلاغ دعوت‌نامه و برگزاری جلسه، نوع رای یا قرار صادره توسط هیأت بدوی را انتخاب کنید:'
                      )}
                    </span>
                    <button
                      type="button"
                      onClick={() => setBoardPhase('invite')}
                      className="text-[11px] font-bold text-amber-700 dark:text-amber-400 hover:underline shrink-0"
                    >
                      بازگشت / ویرایش دعوت به هیات بدوی
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <label
                      className={`cursor-pointer rounded-xl border px-2.5 py-1.5 flex items-center gap-2 transition-all ${
                        boardVerdictChoice === 'expert_order'
                          ? 'border-amber-600 bg-amber-50/75 dark:bg-amber-950/25 ring-2 ring-amber-600/15'
                          : 'border-slate-200 dark:border-slate-800 hover:border-slate-300'
                      }`}
                    >
                      <input
                        type="radio"
                        name="boardVerdictChoice"
                        checked={boardVerdictChoice === 'expert_order'}
                        onChange={() => setBoardVerdictChoice('expert_order')}
                        className="accent-amber-600 shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="text-[11px] font-extrabold text-slate-900 dark:text-white truncate">
                          ۱. ابلاغ رای: اجرای قرار کارشناسی
                        </p>
                        <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                          شماره و تاریخ ابلاغ قرار و نام کارشناس
                        </p>
                      </div>
                    </label>

                    <label
                      className={`cursor-pointer rounded-xl border px-2.5 py-1.5 flex items-center gap-2 transition-all ${
                        boardVerdictChoice === 'verdict_confirm'
                          ? 'border-rose-600 bg-rose-50/70 dark:bg-rose-950/25 ring-2 ring-rose-600/15'
                          : 'border-slate-200 dark:border-slate-800 hover:border-slate-300'
                      }`}
                    >
                      <input
                        type="radio"
                        name="boardVerdictChoice"
                        checked={boardVerdictChoice === 'verdict_confirm'}
                        onChange={() => setBoardVerdictChoice('verdict_confirm')}
                        className="accent-rose-600 shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="text-[11px] font-extrabold text-slate-900 dark:text-white truncate">
                          ۲. ابلاغ رای: تایید عینی برگ تشخیص
                        </p>
                        <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                          رای هیأت بدون اجرای قرار (تایید عینی ارقام)
                        </p>
                      </div>
                    </label>

                    <label
                      className={`cursor-pointer rounded-xl border px-2.5 py-1.5 flex items-center gap-2 transition-all ${
                        boardVerdictChoice === 'verdict_adjust'
                          ? 'border-teal-600 bg-teal-50/75 dark:bg-teal-950/30 ring-2 ring-teal-600/15'
                          : 'border-slate-200 dark:border-slate-800 hover:border-slate-300'
                      }`}
                    >
                      <input
                        type="radio"
                        name="boardVerdictChoice"
                        checked={boardVerdictChoice === 'verdict_adjust'}
                        onChange={() => setBoardVerdictChoice('verdict_adjust')}
                        className="accent-teal-600 shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="text-[11px] font-extrabold text-slate-900 dark:text-white truncate">
                          ۳. ابلاغ رای: تعدیل برگ تشخیص
                        </p>
                        <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                          رای هیأت و ورود ارقام جدید تعدیل‌شده
                        </p>
                      </div>
                    </label>
                  </div>
                </div>
              )}
            </section>
          )}

          {/* BOTTOM WORKSPACE (Dynamic Single-Page Panel with Zero Scroll) */}
          <div className="flex-1 flex flex-col justify-between min-h-0">
            {/* Pending 238 Summary Note + Document Upload */}
            {path === 'article_238' && outcome === 'pending_238' && (
              <section className="rounded-2xl border border-amber-200 dark:border-amber-900/70 bg-white dark:bg-slate-900 px-3 sm:px-4 py-2.5 space-y-2.5">
                <div className="rounded-xl bg-amber-50/60 dark:bg-amber-950/20 border border-amber-200/70 dark:border-amber-900/50 px-3 py-2 flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-amber-500 text-white flex items-center justify-center shrink-0">
                    <Scale className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white">
                      ثبت درخواست رسیدگی ماده ۲۳۸ قانون مالیات‌های مستقیم
                    </h4>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">
                      پرونده با تاریخ اعتراض{' '}
                      <span className="font-mono-num font-bold text-slate-800 dark:text-slate-200">
                        {toPersianDigits(article238Date)}
                      </span>{' '}
                      در وضعیت «در انتظار جلسه ماده ۲۳۸» ذخیره می‌شود و پس از برگزاری جلسه می‌توانید نتیجه را در همین صفحه ثبت کنید.
                    </p>
                  </div>
                </div>

                {renderStageAttachmentBar(
                  'پیوست تصویر لایحه یا رسید ثبت اعتراض ماده ۲۳۸',
                )}
              </section>
            )}

            {/* Model 3: Board Objection Date + Document Upload */}
            {path === 'article_238' && outcome === 'disagree_board' && (
              <section className="rounded-2xl border border-rose-200 dark:border-rose-900/70 bg-white dark:bg-slate-900 px-3 sm:px-4 py-2.5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-rose-100 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 flex items-center justify-center shrink-0">
                      <Gavel className="w-4 h-4 text-rose-600 dark:text-rose-400" />
                    </div>
                    <div className="min-w-0">
                      <h4 className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white">
                        ۳. ثبت تاریخ اعتراض به هیأت حل اختلاف مالیاتی
                      </h4>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        پرونده در وضعیت عدم توافق ماده ۲۳۸ و ارجاع به هیأت حل اختلاف مالیاتی ثبت می‌شود.
                      </p>
                    </div>
                  </div>

                  <div className="w-full sm:w-64 shrink-0">
                    <label className="block text-[11px] font-bold text-rose-800 dark:text-rose-300 mb-1">
                      تاریخ ثبت اعتراض به هیأت حل اختلاف مالیاتی *
                    </label>
                    <JalaliDatePicker
                      compact
                      popoverAlign="left"
                      value={boardDate}
                      onChange={setBoardDate}
                      ariaLabel="تاریخ ثبت اعتراض به هیأت"
                    />
                  </div>
                </div>

                {renderStageAttachmentBar(
                  'پیوست لایحه یا رسید ثبت اعتراض به هیأت حل اختلاف',
                )}
              </section>
            )}

            {/* Board Stage 1: ابلاغ دعوت به هیات بدوی */}
            {path === 'board_followup' && boardPhase === 'invite' && (
              <section className="rounded-2xl bg-white dark:bg-slate-900 border border-amber-200 dark:border-amber-900 px-3 py-2.5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-1.5 border-b border-slate-100 dark:border-slate-800">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="w-7 h-7 rounded-lg bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800 flex items-center justify-center shrink-0">
                      <CalendarClock className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400" />
                    </div>
                    <h3 className="text-xs font-extrabold text-slate-900 dark:text-white truncate">
                      ۳. مشخصات ابلاغ دعوت به جلسه هیأت حل اختلاف بدوی
                    </h3>
                  </div>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    تاریخ رسیدگی به‌عنوان سررسید پیگیری و یادآوری پرونده ثبت می‌شود.
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                  <div className="min-w-0">
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1 truncate">
                      شماره ابلاغ دعوت‌نامه <span className="text-rose-600">*</span>
                    </label>
                    <input
                      type="text"
                      dir="ltr"
                      value={boardInviteNumber}
                      onChange={(e) => setBoardInviteNumber(e.target.value)}
                      placeholder="مثلاً: 1405-4120"
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs sm:text-sm text-slate-900 dark:text-white font-mono-num text-left min-h-[36px]"
                    />
                  </div>

                  <div className="min-w-0">
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1 truncate">
                      تاریخ ابلاغ دعوت‌نامه <span className="text-rose-600">*</span>
                    </label>
                    <JalaliDatePicker
                      compact
                      value={boardInviteNotificationDate}
                      onChange={setBoardInviteNotificationDate}
                      ariaLabel="تاریخ ابلاغ دعوت‌نامه هیأت بدوی"
                    />
                  </div>

                  <div className="min-w-0">
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1 truncate">
                      تاریخ رسیدگی هیأت بدوی <span className="text-rose-600">*</span>
                    </label>
                    <JalaliDatePicker
                      compact
                      popoverAlign="left"
                      value={boardHearingDate}
                      onChange={setBoardHearingDate}
                      ariaLabel="تاریخ رسیدگی هیأت بدوی"
                    />
                  </div>

                  <div className="min-w-0">
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1 truncate">
                      ساعت رسیدگی <span className="text-rose-600">*</span>
                    </label>
                    <input
                      type="text"
                      dir="ltr"
                      value={boardHearingTime}
                      onChange={(e) => setBoardHearingTime(e.target.value)}
                      placeholder="مثلاً: 10:30"
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs sm:text-sm text-slate-900 dark:text-white font-mono-num text-left min-h-[36px]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    توضیحات دعوت‌نامه / شعبه هیأت بدوی (اختیاری)
                  </label>
                  <input
                    type="text"
                    value={boardNotes}
                    onChange={(e) => setBoardNotes(e.target.value)}
                    placeholder="مثلاً: هیأت حل اختلاف شعبه ۳ — حضور نماینده قانونی یا وکیل مالیاتی"
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs text-slate-900 dark:text-white min-h-[36px]"
                  />
                </div>

                {renderStageAttachmentBar(
                  'پیوست تصویر یا فایل ابلاغیه دعوت به هیأت بدوی',
                )}
              </section>
            )}

            {/* Board Stage 2A: ابلاغ رای هیات - اجرای قرار کارشناسی */}
            {path === 'board_followup' &&
              boardPhase === 'verdict' &&
              boardVerdictChoice === 'expert_order' && (
              <section className="rounded-2xl bg-white dark:bg-slate-900 border border-amber-200 dark:border-amber-900 px-3 py-2.5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-1.5 border-b border-slate-100 dark:border-slate-800">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="w-7 h-7 rounded-lg bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800 flex items-center justify-center shrink-0">
                      <UserCheck className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400" />
                    </div>
                    <h3 className="text-xs font-extrabold text-slate-900 dark:text-white truncate">
                      ۳. مشخصات ابلاغ رای هیأت — اجرای قرار کارشناسی
                    </h3>
                  </div>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    ثبت اطلاعات قرار کارشناسی صادرشده پیش از صدور رای قطعی هیأت بدوی
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                  <div className="min-w-0">
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1 truncate">
                      شماره قرار / ابلاغ کارشناسی{' '}
                      <span className="text-rose-600">*</span>
                    </label>
                    <input
                      type="text"
                      dir="ltr"
                      value={expertOrderNumber}
                      onChange={(e) => setExpertOrderNumber(e.target.value)}
                      placeholder="مثلاً: 1405-7741"
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs sm:text-sm text-slate-900 dark:text-white font-mono-num text-left min-h-[36px]"
                    />
                  </div>

                  <div className="min-w-0">
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1 truncate">
                      تاریخ ابلاغ قرار کارشناسی{' '}
                      <span className="text-rose-600">*</span>
                    </label>
                    <JalaliDatePicker
                      compact
                      value={expertOrderDate}
                      onChange={setExpertOrderDate}
                      ariaLabel="تاریخ ابلاغ قرار کارشناسی"
                    />
                  </div>

                  <div className="min-w-0">
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1 truncate">
                      نام کارشناس منتخب <span className="text-rose-600">*</span>
                    </label>
                    <input
                      type="text"
                      value={expertName}
                      onChange={(e) => setExpertName(e.target.value)}
                      placeholder="نام و نام خانوادگی کارشناس"
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs sm:text-sm text-slate-900 dark:text-white min-h-[36px]"
                    />
                  </div>

                  <div className="min-w-0">
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1 truncate">
                      مهلت پیگیری اجرای قرار{' '}
                      <span className="text-rose-600">*</span>
                    </label>
                    <JalaliDatePicker
                      compact
                      popoverAlign="left"
                      value={expertDueDate}
                      onChange={setExpertDueDate}
                      ariaLabel="مهلت پیگیری قرار کارشناسی"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    موضوع قرار کارشناسی / توضیحات تکمیلی (اختیاری)
                  </label>
                  <input
                    type="text"
                    value={boardNotes}
                    onChange={(e) => setBoardNotes(e.target.value)}
                    placeholder="مثلاً: بررسی اسناد و دفاتر قانونی و فاکتورهای خرید دوره..."
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs text-slate-900 dark:text-white min-h-[36px]"
                  />
                </div>

                {renderStageAttachmentBar(
                  'پیوست تصویر ابلاغ قرار کارشناسی / مستندات ارجاع‌شده',
                )}
              </section>
            )}

            {/* Board Stage 2B: ابلاغ رای هیات بدوی - تایید عینی برگ تشخیص */}
            {path === 'board_followup' &&
              boardPhase === 'verdict' &&
              boardVerdictChoice === 'verdict_confirm' && (
              <section className="rounded-2xl bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-900 px-3 py-2.5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-1.5 border-b border-slate-100 dark:border-slate-800">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="w-7 h-7 rounded-lg bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 flex items-center justify-center shrink-0">
                      <Gavel className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
                    </div>
                    <h3 className="text-xs font-extrabold text-slate-900 dark:text-white truncate">
                      ۳. ثبت رای هیأت بدوی — تایید عینی برگ تشخیص (بدون تعدیل)
                    </h3>
                  </div>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    تمامی ارقام برگ تشخیص مبدا عیناً تایید شده و بدون تغییر باقی می‌مانند.
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                  <div className="min-w-0">
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1 truncate">
                      شماره رای هیأت بدوی <span className="text-rose-600">*</span>
                    </label>
                    <input
                      type="text"
                      dir="ltr"
                      value={boardVerdictNumber}
                      onChange={(e) => setBoardVerdictNumber(e.target.value)}
                      placeholder="مثلاً: 1405-9102"
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs sm:text-sm text-slate-900 dark:text-white font-mono-num text-left min-h-[36px]"
                    />
                  </div>

                  <div className="min-w-0">
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1 truncate">
                      تاریخ ابلاغ رای هیأت <span className="text-rose-600">*</span>
                    </label>
                    <JalaliDatePicker
                      compact
                      value={boardVerdictDate}
                      onChange={handleBoardVerdictDateChange}
                      ariaLabel="تاریخ ابلاغ رای هیأت بدوی"
                    />
                  </div>

                  <div className="min-w-0">
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1 truncate">
                      مهلت اقدام / اعتراض بعدی{' '}
                      <span className="text-rose-600">*</span>
                    </label>
                    <JalaliDatePicker
                      compact
                      popoverAlign="left"
                      value={boardVerdictDueDate}
                      onChange={setBoardVerdictDueDate}
                      ariaLabel="مهلت اقدام پس از رای هیأت"
                    />
                  </div>

                  <div className="min-w-0">
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1 truncate">
                      خلاصه رای / توضیحات (اختیاری)
                    </label>
                    <input
                      type="text"
                      value={boardNotes}
                      onChange={(e) => setBoardNotes(e.target.value)}
                      placeholder="توضیحات رای هیأت..."
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs text-slate-900 dark:text-white min-h-[36px]"
                    />
                  </div>
                </div>

                <div className="rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 px-3 py-2 grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
                  <div>
                    <span className="text-slate-500">درآمد مشمول تاییدشده: </span>
                    <span className="font-bold tabular-nums text-slate-900 dark:text-white">
                      {taxCase.taxableIncomeRials !== undefined
                        ? formatRials(taxCase.taxableIncomeRials)
                        : '—'}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500">مالیات متعلق: </span>
                    <span className="font-bold tabular-nums text-slate-900 dark:text-white">
                      {taxCase.assessedTaxRials !== undefined
                        ? formatRials(taxCase.assessedTaxRials)
                        : '—'}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500">جرائم مالیاتی: </span>
                    <span className="font-bold tabular-nums text-slate-900 dark:text-white">
                      {taxCase.taxPenaltiesRials !== undefined
                        ? formatRials(taxCase.taxPenaltiesRials)
                        : '—'}
                    </span>
                  </div>
                  <div>
                    <span className="text-rose-700 dark:text-rose-400 font-semibold">
                      بدهی قطعی‌شده هیأت:{' '}
                    </span>
                    <span className="font-extrabold tabular-nums text-rose-800 dark:text-rose-300">
                      {formatRials(prevDebt)}
                    </span>
                  </div>
                </div>

                {renderStageAttachmentBar('پیوست تصویر یا فایل رای هیأت بدوی')}
              </section>
            )}

            {/* Direct Final Assessment Transfer Metadata */}
            {showFinalSheetInputs && (
              <section className="rounded-2xl bg-white dark:bg-slate-900 border border-teal-200 dark:border-teal-900 px-3 py-2.5 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-1.5 border-b border-slate-100 dark:border-slate-800">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="w-7 h-7 rounded-lg bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 flex items-center justify-center shrink-0">
                      <FileCheck2 className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" />
                    </div>
                    <h3 className="text-xs font-extrabold text-slate-900 dark:text-white truncate">
                      مشخصات برگ قطعی صادره (انتقال مستقیم اطلاعات)
                    </h3>
                  </div>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    تمامی ارقام مالیاتی برگ تشخیص عیناً و بدون تغییر به برگ قطعی جدید ارجاع داده می‌شوند.
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                  <div className="min-w-0">
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1 truncate">
                      شماره برگ قطعی
                    </label>
                    <input
                      type="text"
                      dir="ltr"
                      value={finalDocNumber}
                      onChange={(e) => setFinalDocNumber(e.target.value)}
                      placeholder="شماره ابلاغ برگ قطعی"
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs sm:text-sm text-slate-900 dark:text-white font-mono-num text-left min-h-[36px]"
                    />
                  </div>

                  <div className="min-w-0">
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1 truncate">
                      تاریخ صدور برگ قطعی <span className="text-rose-600">*</span>
                    </label>
                    <JalaliDatePicker
                      compact
                      value={finalIssueDate}
                      onChange={setFinalIssueDate}
                      ariaLabel="تاریخ صدور برگ قطعی"
                    />
                  </div>

                  <div className="min-w-0">
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1 truncate">
                      تاریخ ابلاغ برگ قطعی <span className="text-rose-600">*</span>
                    </label>
                    <JalaliDatePicker
                      compact
                      popoverAlign="left"
                      value={finalNotificationDate}
                      onChange={handleFinalNotificationDateChange}
                      ariaLabel="تاریخ ابلاغ برگ قطعی"
                    />
                  </div>

                  <div className="min-w-0">
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1 truncate">
                      آخرین مهلت اقدام / پرداخت (۳۰ روز){' '}
                      <span className="text-rose-600">*</span>
                    </label>
                    <JalaliDatePicker
                      compact
                      popoverAlign="left"
                      value={finalDueDate}
                      onChange={setFinalDueDate}
                      ariaLabel="آخرین مهلت برگ قطعی"
                    />
                  </div>
                </div>

                {renderStageAttachmentBar('پیوست تصویر یا فایل برگ قطعی صادره')}
              </section>
            )}

            {/* Model 1 & Board Verdict Adjustment: Compact Single-Page Cockpit for New/Adjusted برگ تشخیص Figures */}
            {showAdjustedAssessmentCockpit && (
              <section className="flex-1 rounded-2xl border border-teal-200 dark:border-teal-800 bg-white dark:bg-slate-900 px-3 py-2 flex flex-col justify-between gap-1.5 min-h-0">
                <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 pb-1 border-b border-slate-100 dark:border-slate-800">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <div className="w-6 h-6 rounded-lg bg-teal-600 text-white flex items-center justify-center shrink-0">
                      <Sparkles className="w-3.5 h-3.5" />
                    </div>
                    <h4 className="text-xs font-extrabold text-slate-900 dark:text-white truncate">
                      {path === 'board_followup'
                        ? '۳. ارقام تعدیل‌شده برگ تشخیص بر اساس رای هیأت بدوی'
                        : '۳. ارقام و مشخصات برگ تشخیص جدید (توافق ممیز کل)'}
                    </h4>
                    <span className="hidden xl:inline text-[10px] text-slate-500 dark:text-slate-400">
                      · ارقام برگ تشخیص قبلی بدون تغییر در سوابق حفظ می‌شوند
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={handleCopyPreviousNumbers}
                    className="inline-flex items-center gap-1 rounded-lg bg-teal-50/70 dark:bg-slate-950 border border-teal-200 dark:border-slate-700 hover:border-teal-600 px-2.5 py-1 text-[11px] font-bold text-teal-800 dark:text-teal-300 transition-colors"
                  >
                    <Copy className="w-3 h-3" />
                    <span>کپی ارقام قبلی برای اصلاح سریع</span>
                  </button>
                </div>

                {/* New / Adjusted Assessment Document Metadata & Dates (4 cols) */}
                {path === 'board_followup' ? (
                  <div className="shrink-0 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                    <div className="min-w-0">
                      <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-0.5 truncate">
                        شماره رای هیأت بدوی{' '}
                        <span className="text-rose-600">*</span>
                      </label>
                      <input
                        type="text"
                        dir="ltr"
                        value={boardVerdictNumber}
                        onChange={(e) => setBoardVerdictNumber(e.target.value)}
                        placeholder="مثلاً: 1405-9102"
                        className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs sm:text-sm text-slate-900 dark:text-white font-mono-num text-left min-h-[36px]"
                      />
                    </div>

                    <div className="min-w-0">
                      <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-0.5 truncate">
                        تاریخ ابلاغ رای هیأت{' '}
                        <span className="text-rose-600">*</span>
                      </label>
                      <JalaliDatePicker
                        compact
                        value={boardVerdictDate}
                        onChange={handleBoardVerdictDateChange}
                        ariaLabel="تاریخ ابلاغ رای هیأت بدوی"
                      />
                    </div>

                    <div className="min-w-0">
                      <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-0.5 truncate">
                        شماره برگ تشخیص تعدیل‌شده
                      </label>
                      <input
                        type="text"
                        dir="ltr"
                        value={newDocNumber}
                        onChange={(e) => setNewDocNumber(e.target.value)}
                        placeholder="مثلاً: 1405-98241-3"
                        className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs sm:text-sm text-slate-900 dark:text-white font-mono-num text-left min-h-[36px]"
                      />
                    </div>

                    <div className="min-w-0">
                      <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-0.5 truncate">
                        آخرین مهلت اقدام / پرداخت (۳۰ روز){' '}
                        <span className="text-rose-600">*</span>
                      </label>
                      <JalaliDatePicker
                        compact
                        popoverAlign="left"
                        value={newDueDate}
                        onChange={setNewDueDate}
                        ariaLabel="آخرین مهلت برگ تشخیص تعدیل‌شده"
                      />
                    </div>
                  </div>
                ) : (
                  <div className="shrink-0 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                    <div className="min-w-0">
                      <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-0.5 truncate">
                        شماره برگ تشخیص جدید
                      </label>
                      <input
                        type="text"
                        dir="ltr"
                        value={newDocNumber}
                        onChange={(e) => setNewDocNumber(e.target.value)}
                        placeholder="مثلاً: 1405-98241-2"
                        className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs sm:text-sm text-slate-900 dark:text-white font-mono-num text-left min-h-[36px]"
                      />
                    </div>

                    <div className="min-w-0">
                      <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-0.5 truncate">
                        تاریخ صدور جدید <span className="text-rose-600">*</span>
                      </label>
                      <JalaliDatePicker
                        compact
                        value={newIssueDate}
                        onChange={setNewIssueDate}
                        ariaLabel="تاریخ صدور برگ تشخیص جدید"
                      />
                    </div>

                    <div className="min-w-0">
                      <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-0.5 truncate">
                        تاریخ ابلاغ جدید <span className="text-rose-600">*</span>
                      </label>
                      <JalaliDatePicker
                        compact
                        popoverAlign="left"
                        value={newNotificationDate}
                        onChange={handleNewNotificationDateChange}
                        ariaLabel="تاریخ ابلاغ برگ تشخیص جدید"
                      />
                    </div>

                    <div className="min-w-0">
                      <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-0.5 truncate">
                        آخرین مهلت اعتراض / اقدام (۳۰ روز){' '}
                        <span className="text-rose-600">*</span>
                      </label>
                      <JalaliDatePicker
                        compact
                        popoverAlign="left"
                        value={newDueDate}
                        onChange={setNewDueDate}
                        ariaLabel="آخرین مهلت برگ تشخیص جدید"
                      />
                    </div>
                  </div>
                )}

                {/* Numeric Cockpit (9 cols) + Agreement Notes (3 cols) */}
                <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-2 items-stretch min-h-0">
                  <div className="lg:col-span-9 flex flex-col justify-between gap-1.5 min-w-0">
                    {/* Row A: 4 Primary Numeric Figures */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center justify-between gap-1 mb-0.5">
                          <label className="text-[11px] font-semibold text-slate-700 dark:text-slate-300 truncate">
                            درآمد مشمول مالیات جدید
                          </label>
                          {taxCase.taxableIncomeRials !== undefined && (
                            <span
                              title={`قبلی: ${formatRials(taxCase.taxableIncomeRials)}`}
                              className="text-[10px] text-slate-400 tabular-nums truncate shrink-0 max-w-[45%]"
                            >
                              {formatGroupedDigits(taxCase.taxableIncomeRials)}
                            </span>
                          )}
                        </div>
                        <FormattedNumberInput
                          compact
                          value={taxableIncomeInput}
                          onChange={setTaxableIncomeInput}
                          ariaLabel="درآمد مشمول مالیات جدید"
                        />
                      </div>

                      <div className="min-w-0">
                        <div className="flex items-center justify-between gap-1 mb-0.5">
                          <label
                            title="مشوق تبصره ۷ ماده ۱۰۵ قانون مالیات‌های مستقیم"
                            className="text-[11px] font-semibold text-slate-700 dark:text-slate-300 truncate"
                          >
                            مشوق تبصره ۷ ماده ۱۰۵ ق.م.م
                          </label>
                          {taxCase.article105IncentiveRials !== undefined && (
                            <span
                              title={`قبلی: ${formatRials(taxCase.article105IncentiveRials)}`}
                              className="text-[10px] text-slate-400 tabular-nums truncate shrink-0 max-w-[45%]"
                            >
                              {formatGroupedDigits(
                                taxCase.article105IncentiveRials,
                              )}
                            </span>
                          )}
                        </div>
                        <FormattedNumberInput
                          compact
                          value={article105IncentiveInput}
                          onChange={setArticle105IncentiveInput}
                          ariaLabel="مشوق تبصره ۷ ماده ۱۰۵ جدید"
                        />
                      </div>

                      <div className="min-w-0">
                        <div className="flex items-center justify-between gap-1 mb-0.5">
                          <label className="text-[11px] font-semibold text-slate-700 dark:text-slate-300 truncate">
                            مالیات متعلق جدید
                          </label>
                          {taxCase.assessedTaxRials !== undefined && (
                            <span
                              title={`قبلی: ${formatRials(taxCase.assessedTaxRials)}`}
                              className="text-[10px] text-slate-400 tabular-nums truncate shrink-0 max-w-[45%]"
                            >
                              {formatGroupedDigits(taxCase.assessedTaxRials)}
                            </span>
                          )}
                        </div>
                        <FormattedNumberInput
                          compact
                          value={assessedTaxInput}
                          onChange={(val) => updateDebtComponent('assessed', val)}
                          ariaLabel="مالیات متعلق جدید"
                        />
                      </div>

                      <div className="min-w-0">
                        <div className="flex items-center justify-between gap-1 mb-0.5">
                          <label
                            title="اضافه می‌شود: جرائم مالیاتی تا تاریخ صدور برگه تشخیص"
                            className="text-[11px] font-semibold text-slate-700 dark:text-slate-300 truncate"
                          >
                            اضافه می‌شود: جرائم مالیاتی
                          </label>
                          {taxCase.taxPenaltiesRials !== undefined && (
                            <span
                              title={`قبلی: ${formatRials(taxCase.taxPenaltiesRials)}`}
                              className="text-[10px] text-slate-400 tabular-nums truncate shrink-0 max-w-[45%]"
                            >
                              {formatGroupedDigits(taxCase.taxPenaltiesRials)}
                            </span>
                          )}
                        </div>
                        <FormattedNumberInput
                          compact
                          value={taxPenaltiesInput}
                          onChange={(val) =>
                            updateDebtComponent('penalties', val)
                          }
                          ariaLabel="جرائم مالیاتی جدید"
                        />
                      </div>
                    </div>

                    {/* Row B: Deductions (8 cols) + New Final Tax Debt & Delta (4 cols) */}
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-2 items-stretch">
                      <div className="lg:col-span-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/75 dark:bg-slate-950/60 px-2.5 py-1.5 flex flex-col justify-between gap-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-extrabold text-rose-700 dark:text-rose-400">
                            کسر می‌شود:
                          </span>
                          <span className="text-[10px] text-slate-500 dark:text-slate-400">
                            اقلام کاهنده جدید (مبالغ قبلی در سمت چپ عنوان)
                          </span>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          <div className="min-w-0">
                            <div className="flex items-center justify-between gap-1 mb-0.5">
                              <label className="text-[11px] font-semibold text-slate-700 dark:text-slate-300 truncate">
                                بخشودگی مالیاتی
                              </label>
                              {taxCase.taxExemptionRials !== undefined && (
                                <span className="text-[10px] text-slate-400 tabular-nums shrink-0">
                                  {formatGroupedDigits(taxCase.taxExemptionRials)}
                                </span>
                              )}
                            </div>
                            <FormattedNumberInput
                              compact
                              value={taxExemptionInput}
                              onChange={(val) =>
                                updateDebtComponent('exemption', val)
                              }
                              ariaLabel="بخشودگی مالیاتی جدید"
                            />
                          </div>

                          <div className="min-w-0">
                            <div className="flex items-center justify-between gap-1 mb-0.5">
                              <label className="text-[11px] font-semibold text-slate-700 dark:text-slate-300 truncate">
                                مالیات پرداختی
                              </label>
                              {taxCase.paidTaxRials !== undefined && (
                                <span className="text-[10px] text-slate-400 tabular-nums shrink-0">
                                  {formatGroupedDigits(taxCase.paidTaxRials)}
                                </span>
                              )}
                            </div>
                            <FormattedNumberInput
                              compact
                              value={paidTaxInput}
                              onChange={(val) => updateDebtComponent('paid', val)}
                              ariaLabel="مالیات پرداختی جدید"
                            />
                          </div>

                          <div className="min-w-0">
                            <div className="flex items-center justify-between gap-1 mb-0.5">
                              <label className="text-[11px] font-semibold text-slate-700 dark:text-slate-300 truncate">
                                جوائز خوش حسابی
                              </label>
                              {taxCase.goodComplianceRewardRials !== undefined && (
                                <span className="text-[10px] text-slate-400 tabular-nums shrink-0">
                                  {formatGroupedDigits(
                                    taxCase.goodComplianceRewardRials,
                                  )}
                                </span>
                              )}
                            </div>
                            <FormattedNumberInput
                              compact
                              value={goodComplianceRewardInput}
                              onChange={(val) =>
                                updateDebtComponent('reward', val)
                              }
                              ariaLabel="جوائز خوش حسابی جدید"
                            />
                          </div>
                        </div>
                      </div>

                      {/* New Final Tax Debt + Delta */}
                      <div className="lg:col-span-4 rounded-xl border border-teal-200 dark:border-teal-800 bg-teal-50/75 dark:bg-teal-950/35 px-2.5 py-1.5 flex flex-col justify-between gap-1 min-w-0">
                        <div className="flex items-center justify-between gap-1">
                          <label className="text-xs font-extrabold text-teal-950 dark:text-teal-200 truncate">
                            بدهی مالیاتی جدید
                          </label>
                          {calculatedTaxDebtPreview !== '' && (
                            <button
                              type="button"
                              onClick={() => {
                                setTaxDebtManualOverride(false);
                                setTaxDebtInput(calculatedTaxDebtPreview);
                              }}
                              className="rounded-md bg-white dark:bg-slate-900 border border-teal-300 dark:border-teal-700 px-1.5 py-0.5 text-[10px] font-bold text-teal-800 dark:text-teal-300 hover:bg-teal-100/60 shrink-0"
                            >
                              خودکار ({formatGroupedDigits(calculatedTaxDebtPreview)})
                            </button>
                          )}
                        </div>

                        <FormattedNumberInput
                          compact
                          value={taxDebtInput}
                          onChange={(val) => {
                            setTaxDebtManualOverride(val !== '');
                            setTaxDebtInput(val);
                          }}
                          ariaLabel="بدهی مالیاتی جدید"
                          className="font-extrabold border-teal-300 dark:border-teal-800"
                        />

                        <div className="flex items-center justify-between gap-1 text-[10px] min-w-0">
                          {debtDelta !== undefined && prevDebt > 0 ? (
                            <span
                              className={`font-bold tabular-nums truncate ${
                                debtDelta < 0
                                  ? 'text-emerald-700 dark:text-emerald-400'
                                  : debtDelta > 0
                                    ? 'text-rose-700 dark:text-rose-400'
                                    : 'text-slate-600 dark:text-slate-300'
                              }`}
                            >
                              {debtDelta < 0
                                ? `کاهش: ${formatRials(Math.abs(debtDelta))}`
                                : debtDelta > 0
                                  ? `افزایش: ${formatRials(debtDelta)}`
                                  : 'بدون تغییر'}
                            </span>
                          ) : (
                            <span className="text-slate-500 dark:text-slate-400 tabular-nums truncate">
                              قبلی: {formatRials(prevDebt)}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Agreement / Verdict Notes & Attachment Column (3 cols) */}
                  <div className="lg:col-span-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 px-2.5 py-1.5 flex flex-col justify-between gap-1.5 min-w-0">
                    <div className="flex-1 flex flex-col min-h-0">
                      <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1 shrink-0">
                        {path === 'board_followup'
                          ? 'خلاصه رای هیأت بدوی / توضیحات'
                          : 'شرح توافق / شماره صورتجلسه ممیز کل'}
                      </label>
                      <textarea
                        rows={2}
                        value={newNotes}
                        onChange={(e) => setNewNotes(e.target.value)}
                        placeholder={
                          path === 'board_followup'
                            ? 'توضیحات مربوط به تعدیل ارقام در رای هیأت بدوی...'
                            : 'توضیحات مربوط به صورتجلسه توافق ماده ۲۳۸...'
                        }
                        className="w-full flex-1 min-h-[52px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-600 resize-none"
                      />
                    </div>

                    {renderStageAttachmentBar(
                      path === 'board_followup'
                        ? 'اسناد رای هیأت'
                        : 'سند توافق / برگه جدید',
                      true,
                    )}
                  </div>
                </div>
              </section>
            )}
          </div>
        </div>
      </form>

      {/* Full-Width Compact Sticky Bottom Action Bar (46px) */}
      <footer className="shrink-0 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 px-3 sm:px-5 lg:px-6 py-1.5">
        <div className="w-full flex flex-wrap items-center justify-between gap-2">
          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
            {showFinalSheetInputs
              ? 'با تایید، وضعیت برگ تشخیص ثبت و برگ قطعی به‌صورت مستقیم صادر می‌شود.'
              : path === 'board_followup'
                ? boardPhase === 'invite'
                  ? 'با تایید، دعوت‌نامه و زمان رسیدگی هیأت بدوی در پرونده ثبت و سررسید به تاریخ رسیدگی به‌روزرسانی می‌شود.'
                  : boardVerdictChoice === 'expert_order'
                    ? 'با تایید، رای اجرای قرار کارشناسی و مشخصات کارشناس در سوابق پرونده ثبت می‌شود.'
                    : boardVerdictChoice === 'verdict_confirm'
                      ? 'با تایید، رای هیأت مبنی بر تایید عینی برگ تشخیص بدون تغییر ارقام ثبت می‌شود.'
                      : 'با تایید، برگ تشخیص تعدیل‌شده بر اساس رای هیأت ثبت و ارقام قبلی در سوابق حفظ می‌شوند.'
                : path === 'article_238' && outcome === 'agree_new_assessment'
                  ? 'با تایید، برگ تشخیص جدید با ارقام واردشده ثبت و ارقام قبلی در سوابق حفظ می‌شوند.'
                  : path === 'article_238' && outcome === 'disagree_board'
                    ? 'با تایید، وضعیت پرونده به ارجاع اعتراض به هیأت تغییر می‌یابد.'
                    : 'با تایید، پرونده در وضعیت اعتراض ماده ۲۳۸ ق.م.م ذخیره می‌شود.'}
          </p>

          <div className="flex items-center gap-2 mr-auto">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="rounded-xl border border-slate-300 dark:border-slate-700 px-4 py-1.5 text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 min-h-[36px]"
            >
              انصراف
            </button>

            <button
              type="submit"
              form="full-screen-workflow-form"
              disabled={isSubmitting}
              className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white px-5 py-1.5 text-xs sm:text-sm font-semibold min-h-[36px] transition-colors"
            >
              <CalendarCheck2 className="w-4 h-4" />
              <span>
                {showFinalSheetInputs
                  ? 'تایید و صدور مستقیم برگ قطعی'
                  : path === 'board_followup'
                    ? boardPhase === 'invite'
                      ? 'ثبت ابلاغ دعوت به هیأت بدوی'
                      : boardVerdictChoice === 'expert_order'
                        ? 'ثبت رای اجرای قرار کارشناسی'
                        : boardVerdictChoice === 'verdict_confirm'
                          ? 'ثبت رای تایید عینی برگ تشخیص'
                          : 'ثبت رای هیأت و برگ تشخیص تعدیل‌شده'
                    : path === 'article_238' && outcome === 'agree_new_assessment'
                      ? 'ثبت توافق و صدور برگ تشخیص جدید'
                      : path === 'article_238' && outcome === 'disagree_board'
                        ? 'ثبت اعتراض به هیأت'
                        : 'ذخیره وضعیت اعتراض ماده ۲۳۸'}
              </span>
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};
