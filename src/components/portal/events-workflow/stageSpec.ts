import {BOARD_LEVEL_LABELS} from '../../../config/stageFlowConfig';
import {
  BoardInviteRescheduleKind,
  CaseEventType,
  TaxCase,
  TaxCaseEvent,
} from '../../../types/tax';
import {DerivedTaxCaseState} from '../../../utils/caseLifecycle';

export interface StageQuestionOption {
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

export interface StageQuestionSpec {
  question: string;
  options: StageQuestionOption[];
}

export function buildStageSpec(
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
            ? 'با ثبت، توقف اعتراض ماده ۲۵۱ مکرر برداشته شده و پرونده به مرحلهٔ «ماده ۲۵۱ مکرر (در حال رسیدگی)» منتقل می‌شود (امکان اعتراض هم‌عرض / رأی مستقیم ماده ۶۳ محفوظ است).'
            : 'با ثبت، پرونده با دلیل «رد شد» مختومه می‌شود؛ اما امکان اعتراض هم‌عرض / رأی مستقیم (ماده ۶۳) و ماده ۲۵۱ مکرر همچنان محفوظ است.',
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
    default: {
      const opts: StageQuestionOption[] = [];
      if (allowedSet.has('divan_recomplaint')) {
        opts.push({
          id: 'divan_recomplaint',
          title: 'اعتراض هم‌عرض / رأی مستقیم (م ۶۳)',
          subtitle:
            'ثبت درخواست رأی مستقیم طبق ماده ۶۳ دیوان عدالت اداری پس از رد شکایت اول',
          badgeText: 'ماده ۶۳',
          eventType: 'divan_recomplaint',
          previewText:
            'با ثبت، پرونده از وضعیت مختومه خارج شده و به مرحلهٔ «اعتراض هم‌عرض / رأی مستقیم (م ۶۳)» می‌رود.',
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
      }
      if (opts.length > 0) {
        const hasDivanRecomplaint = allowedSet.has('divan_recomplaint');
        const hasArt251 = allowedSet.has('art251_objection');
        return {
          question:
            hasDivanRecomplaint && hasArt251
              ? 'آیا قصد ثبت اعتراض هم‌عرض / رأی مستقیم (م ۶۳) یا ماده ۲۵۱ مکرر دارید؟'
              : hasDivanRecomplaint
                ? 'آیا قصد ثبت اعتراض هم‌عرض / رأی مستقیم (ماده ۶۳) دارید؟'
                : 'آیا قصد ثبت اعتراض فوق‌العاده ماده ۲۵۱ مکرر دارید؟',
          options: opts,
        };
      }
      return {
        question: 'این پرونده مختومه شده است',
        options: [],
      };
    }
  }
}

export const FINAL_SHEET_EXECUTIVE_SHORTCUT_OPTIONS: Partial<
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

export function findMatchingOptionId(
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
