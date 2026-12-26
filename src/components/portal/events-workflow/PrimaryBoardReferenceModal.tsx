import React from 'react';
import {
  ArrowRight,
  BookOpen,
  FileCheck2,
  Landmark,
  Users,
} from 'lucide-react';
import {useModalAccessibility} from '../../../hooks/useModalAccessibility';

export type PrimaryBoardReferenceKey =
  | 'article244'
  | 'authorized'
  | 'taxpayer_obligations'
  | 'authority_obligations'
  | 'art238_law'
  | 'art238_authorized'
  | 'art238_taxpayer'
  | 'art238_authority'
  | 'art247_law'
  | 'art247_authorized'
  | 'art247_taxpayer'
  | 'art247_authority'
  | 'art251_law'
  | 'art251_authorized'
  | 'art251_taxpayer'
  | 'art251_authority'
  | 'art251m_law'
  | 'art251m_authorized'
  | 'art251m_taxpayer'
  | 'art251m_authority';

interface PrimaryBoardReferenceModalProps {
  activeKey: PrimaryBoardReferenceKey | null;
  onClose: () => void;
}

const ARTICLE_244_INTRO =
  'ماده ۲۴۴- مرجع رسیدگی به کلیه اختلاف‌های مالیاتی جز در مواردی که ضمن مقررات این قانون مرجع دیگری پیش‌بینی‌شده، هیأت حل اختلافات مالیاتی است. هر هیأت حل اختلاف مالیاتی از سه نفر به شرح زیر تشکیل می‌شود:';

const ARTICLE_244_CLAUSES = [
  '۱- یک نفر نماینده سازمان امور مالیاتی کشور',
  '۲- یک نفر از میان قضات بازنشسته یا حقوق‌دانان مطلع در امور مالیاتی با شرط وثاقت و امانت به درخواست سازمان امور مالیاتی و انتخاب رئیس کل دادگستری هر استان',
  '۳- یک نفر نماینده از اتاق بازرگانی، صنایع و معادن و کشاورزی ایران، اتاق تعاون ایران، جامعه حسابداران رسمی ایران، جامعه مشاوران رسمی مالیاتی ایران، مجامع حرفه‌ای، اتاق اصناف ایران، شورای اسلامی شهر، کانون وکلا، مرکز وکلا، کارشناسان رسمی و مشاوران خانواده که برای مدت سه سال منصوب می‌شوند. مؤدی همزمان با اعتراض به برگ تشخیص یا مطالبه مالیات یکی از مراجع این بند را به عنوان نماینده خود جهت شرکت در جلسات هیأت حل اختلاف مالیاتی معرفی می‌نماید. در صورتی که برگ تشخیص مالیات ابلاغ قانونی شده باشد و یا همزمان با تسلیم اعتراض به برگ تشخیص در مهلت قانونی مؤدی انتخاب خود را اعلام ننماید، با توجه به نوع فعالیت مؤدی یا موضوع مالیات مورد رسیدگی، از بین نمایندگان مزبور با رعایت تبصره (۵) این ماده یک نفر انتخاب می‌شود.',
];

const ARTICLE_244_NOTES: Array<{title: string; text: string}> = [
  {
    title: 'تبصره ۱',
    text: 'جلسات هیأت‌های حل اختلاف مالیاتی با حضور هر سه عضو رسمیت می‌یابد و رأی هیأت با اکثریت آراء قطعی و لازم‌الاجراء است، ولی نظر اقلیت باید در متن رأی قید گردد.',
  },
  {
    title: 'تبصره ۲',
    text: 'هیأت‌های حل اختلاف مالیاتی دارای استقلال کامل بوده و صرفاً اداره امور دبیرخانه‌ای هیأت‌های حل اختلاف مالیاتی و تشکیل جلسات هیأت‌ها به عهده سازمان امور مالیاتی می‌باشد. انشای رأی با رعایت اصل عدالت و بی‌طرفی کلیه اعضا و متکی به اسناد و مدارک مثبته و دلایل و شواهد متقن در همان جلسه و یا حداکثر ظرف سه روز کاری پس از برگزاری جلسه، توسط نماینده بند (۲) این ماده به عمل آمده و به امضای تمامی اعضا می‌رسد. مؤدی یا نماینده قانونی وی مجاز به حضور کامل در جلسه و ارائه دفاعیات به صورت کتبی یا شفاهی است. اظهارات شفاهی باید در صورتجلسه قید و به امضای وی برسد. سازمان امور مالیاتی به منظور اعمال نظارت مؤثر بر عملکرد هیأت‌های حل اختلاف مالیاتی، مکلف است نسبت به مستندسازی فرآیند برگزاری جلسات هیأت به نحو مقتضی اقدام کند.',
  },
  {
    title: 'تبصره ۳',
    text: 'تعیین حق‌الزحمه اعضای موضوع بندهای (۲) و (۳) این ماده متناسب با تعداد و مدت جلسات و نیز مراحل، منابع مالیاتی و پرونده‌های مورد رسیدگی از محل اعتباری که به همین منظور در بودجه سالانه سازمان امور مالیاتی کشور پیش‌بینی می‌شود، مطابق دستورالعملی است که توسط سازمان مذکور تهیه و ابلاغ می‌گردد. حق‌الزحمه اعضا به صورت متمرکز از طرف سازمان امور مالیاتی کشور به حساب اعضا پرداخت می‌شود.',
  },
  {
    title: 'تبصره ۴',
    text: 'سازمان امور مالیاتی مکلف است نمایندگان معرفی‌شده در اجرای بندهای (۲) و (۳) این ماده را به عنوان اعضای هیأت‌های حل اختلاف مالیاتی بپذیرد و با رعایت تبصره (۵) این ماده از آنها جهت شرکت در هیأت‌های مزبور دعوت نماید.',
  },
  {
    title: 'تبصره ۵',
    text: 'اسامی کلیه افراد معرفی‌شده توسط رئیس کل دادگستری هر استان، مدیر کل مالیاتی استان و مراجع مذکور در بند (۳) این ماده به تفکیک شهرستان‌ها در سامانه‌ای که به صورت متمرکز و حداکثر ظرف سه ماه پس از لازم‌الاجراء شدن این قانون توسط سازمان امور مالیاتی کشور ایجاد می‌شود، درج می‌گردد. انتخاب افراد موضوع بندهای (۱)، (۲) و (۳) برای هر پرونده در مواردی که در شهرستان مورد نظر بیشتر از یک نفر وجود داشته باشد، به صورت تصادفی توسط سامانه مزبور انجام می‌شود. این سامانه مستقیماً زیر نظر رئیس کل سازمان امور مالیاتی، مدیریت می‌گردد.',
  },
  {
    title: 'تبصره ۶',
    text: 'سازمان امور مالیاتی کشور مکلف است حداقل یک هفته قبل از تشکیل جلسه هیأت به نحو مقتضی زمینه دسترسی اعضای هیأت حل اختلاف مالیاتی را برابر مقررات مربوط به مندرجات پرونده مورد اعتراض فراهم نماید.',
  },
  {
    title: 'تبصره ۷',
    text: 'هر یک از افراد مذکور در بندهای (۲) و (۳) این ماده در صورتی که بیشتر از سه جلسه متوالی یا چهار جلسه متناوب در یک سال از حضور در جلسات هیأت خودداری نمایند، حکم آنان لغو می‌شود و رئیس کل دادگستری هر استان و مرجع مربوط، حسب مورد، موظف است ظرف ده روز کاری فرد جایگزین را معرفی نماید.',
  },
  {
    title: 'تبصره ۸',
    text: 'به منظور اجرای عدالت و اصل استقلال و بی‌طرفی و رعایت حقوق شهروندی و نظارت مؤثر، سازمان امور مالیاتی مکلف است ساختار اداره هیأت‌های حل اختلاف مالیاتی را به صورت مستقل، تحت عنوان مرکز دادرسی مالیاتی در ساختار خود ذیل رئیس کل سازمان ایجاد نماید. واحدهای دادرسی مالیاتی در هر استان مستقل از اداره کل مالیاتی استان تشکیل می‌شود.',
  },
  {
    title: 'تبصره ۹',
    text: 'پس از استقرار سامانه مؤدیان، ثبت اعتراض توسط مؤدی، انتخاب یکی از مراجع موضوع بند (۳) این ماده، ارائه هرگونه لایحه به هیأت‌های حل اختلاف، مشاهده اسناد، مدارک و اطلاعات مورد نیاز، ابلاغ تاریخ تشکیل جلسات هیأت، اطلاع از نتایج دادرسی و هرگونه اطلاع دیگر در خصوص پرونده دادرسی مالیاتی از طریق سامانه مذکور انجام می‌شود.',
  },
  {
    title: 'تبصره ۱۰',
    text: 'سازمان امور مالیاتی کشور مکلف است زمینه دسترسی کامل مؤدی و یا نماینده قانونی وی به مفاد پرونده مورد اعتراض را حداقل یک هفته قبل از تشکیل هیأت فراهم نماید.',
  },
  {
    title: 'تبصره ۱۱',
    text: 'عضویت همزمان در فهرست نمایندگان بندهای (۲) و (۳) موضوع این ماده ممنوع است.',
  },
];

const REFERENCE_META: Record<
  PrimaryBoardReferenceKey,
  {
    title: string;
    subtitle: string;
    Icon: React.FC<{className?: string; 'aria-hidden'?: boolean}>;
  }
> = {
  article244: {
    title: 'متن ماده ۲۴۴ ق.م.م',
    subtitle: 'هیأت حل اختلاف مالیاتی · قانون مالیات‌های مستقیم',
    Icon: BookOpen,
  },
  authorized: {
    title: 'افراد مجاز',
    subtitle: 'افراد مجاز و مدارک احراز هویت (سمت قانونی)',
    Icon: Users,
  },
  taxpayer_obligations: {
    title: 'الزامات مودی',
    subtitle: 'مدارک و مستندات دفاعی و حقوق حین برگزاری جلسه',
    Icon: FileCheck2,
  },
  authority_obligations: {
    title: 'الزامات سازمان امور مالیاتی',
    subtitle: 'شرح ماده ۲۴۶ قانون مالیات‌های مستقیم',
    Icon: Landmark,
  },
  art238_law: {
    title: 'متن ماده ۲۳۸ ق.م.م',
    subtitle: 'اعتراض به برگ تشخیص و رسیدگی مجدد · قانون مالیات‌های مستقیم',
    Icon: BookOpen,
  },
  art238_authorized: {
    title: 'افراد مجاز',
    subtitle: 'افراد مجاز برای حضور و اقدام در جلسه رسیدگی مجدد (ماده ۲۳۸ ق.م.م)',
    Icon: Users,
  },
  art238_taxpayer: {
    title: 'الزامات مودی',
    subtitle: 'کنترل اولیه، انتخاب مسیر قانونی و الزامات پیگیری (ماده ۲۳۸ ق.م.م)',
    Icon: FileCheck2,
  },
  art238_authority: {
    title: 'الزامات سازمان',
    subtitle: 'الزامات در مرحله توافق و رسیدگی مجدد (ماده ۲۳۸ ق.م.م)',
    Icon: Landmark,
  },
  art247_law: {
    title: 'متن ماده ۲۴۷ ق.م.م',
    subtitle: 'هیأت حل اختلاف مالیاتی تجدیدنظر · قانون مالیات‌های مستقیم',
    Icon: BookOpen,
  },
  art247_authorized: {
    title: 'افراد مجاز',
    subtitle: 'افراد مجاز برای ثبت اعتراض و حضور در جلسه هیأت تجدیدنظر (ماده ۲۴۷ ق.م.م)',
    Icon: Users,
  },
  art247_taxpayer: {
    title: 'الزامات مودی',
    subtitle: 'الزامات مودی در مرحله اعتراض و هیأت تجدیدنظر (ماده ۲۴۷ ق.م.م)',
    Icon: FileCheck2,
  },
  art247_authority: {
    title: 'الزامات سازمان امور مالیاتی',
    subtitle: 'الزامات سازمان امور مالیاتی و هیأت تجدیدنظر (ماده ۲۴۷ ق.م.م)',
    Icon: Landmark,
  },
  art251_law: {
    title: 'متن ماده ۲۵۱ ق.م.م',
    subtitle: 'شورای عالی مالیاتی · قانون مالیات‌های مستقیم',
    Icon: BookOpen,
  },
  art251_authorized: {
    title: 'افراد مجاز',
    subtitle: 'افراد مجاز برای تنظیم، امضا و تسلیم شکوائیه (شورای عالی مالیاتی)',
    Icon: Users,
  },
  art251_taxpayer: {
    title: 'الزامات مودی',
    subtitle: 'الزامات مودی در مرحله شکایت به شورای عالی مالیاتی (ماده ۲۵۱ ق.م.م)',
    Icon: FileCheck2,
  },
  art251_authority: {
    title: 'الزامات سازمان امور مالیاتی',
    subtitle: 'الزامات شعب شورای عالی مالیاتی و سازمان امور مالیاتی (ماده ۲۵۱ ق.م.م)',
    Icon: Landmark,
  },
  art251m_law: {
    title: 'متن ماده ۲۵۱ مکرر ق.م.م',
    subtitle: 'هیئت ماده ۲۵۱ مکرر · قانون مالیات‌های مستقیم',
    Icon: BookOpen,
  },
  art251m_authorized: {
    title: 'افراد مجاز',
    subtitle: 'افراد مجاز برای ثبت و امضای درخواست (هیئت ماده ۲۵۱ مکرر)',
    Icon: Users,
  },
  art251m_taxpayer: {
    title: 'الزامات مودی',
    subtitle: 'الزامات مودی در مرحله اعتراض ماده ۲۵۱ مکرر ق.م.م',
    Icon: FileCheck2,
  },
  art251m_authority: {
    title: 'الزامات سازمان امور مالیاتی',
    subtitle: 'الزامات دبیرخانه، هیئت سه‌نفره و سازمان امور مالیاتی (ماده ۲۵۱ مکرر ق.م.م)',
    Icon: Landmark,
  },
};

export const PRIMARY_BOARD_REFERENCE_BUTTONS: Array<{
  key: PrimaryBoardReferenceKey;
  label: string;
  Icon: React.FC<{className?: string; 'aria-hidden'?: boolean}>;
}> = [
  {key: 'article244', label: 'متن ماده ۲۴۴ ق.م.م', Icon: BookOpen},
  {key: 'authorized', label: 'افراد مجاز', Icon: Users},
  {key: 'taxpayer_obligations', label: 'الزامات مودی', Icon: FileCheck2},
  {
    key: 'authority_obligations',
    label: 'الزامات سازمان امور مالیاتی',
    Icon: Landmark,
  },
];

export const ARTICLE_238_REFERENCE_BUTTONS: Array<{
  key: PrimaryBoardReferenceKey;
  label: string;
  Icon: React.FC<{className?: string; 'aria-hidden'?: boolean}>;
}> = [
  {key: 'art238_law', label: 'متن قانون', Icon: BookOpen},
  {key: 'art238_authorized', label: 'افراد مجاز', Icon: Users},
  {key: 'art238_taxpayer', label: 'الزامات مودی', Icon: FileCheck2},
  {key: 'art238_authority', label: 'الزامات سازمان', Icon: Landmark},
];

export const ARTICLE_247_REFERENCE_BUTTONS: Array<{
  key: PrimaryBoardReferenceKey;
  label: string;
  Icon: React.FC<{className?: string; 'aria-hidden'?: boolean}>;
}> = [
  {key: 'art247_law', label: 'متن ماده ۲۴۷ ق.م.م', Icon: BookOpen},
  {key: 'art247_authorized', label: 'افراد مجاز', Icon: Users},
  {key: 'art247_taxpayer', label: 'الزامات مودی', Icon: FileCheck2},
  {
    key: 'art247_authority',
    label: 'الزامات سازمان امور مالیاتی',
    Icon: Landmark,
  },
];

export const ARTICLE_251_REFERENCE_BUTTONS: Array<{
  key: PrimaryBoardReferenceKey;
  label: string;
  Icon: React.FC<{className?: string; 'aria-hidden'?: boolean}>;
}> = [
  {key: 'art251_law', label: 'متن ماده ۲۵۱ ق.م.م', Icon: BookOpen},
  {key: 'art251_authorized', label: 'افراد مجاز', Icon: Users},
  {key: 'art251_taxpayer', label: 'الزامات مودی', Icon: FileCheck2},
  {
    key: 'art251_authority',
    label: 'الزامات سازمان امور مالیاتی',
    Icon: Landmark,
  },
];

export const ARTICLE_251M_REFERENCE_BUTTONS: Array<{
  key: PrimaryBoardReferenceKey;
  label: string;
  Icon: React.FC<{className?: string; 'aria-hidden'?: boolean}>;
}> = [
  {key: 'art251m_law', label: 'متن ماده ۲۵۱ مکرر ق.م.م', Icon: BookOpen},
  {key: 'art251m_authorized', label: 'افراد مجاز', Icon: Users},
  {key: 'art251m_taxpayer', label: 'الزامات مودی', Icon: FileCheck2},
  {
    key: 'art251m_authority',
    label: 'الزامات سازمان امور مالیاتی',
    Icon: Landmark,
  },
];

export const PrimaryBoardReferenceModal: React.FC<
  PrimaryBoardReferenceModalProps
> = ({activeKey, onClose}) => {
  const open = activeKey !== null;
  const dialogRef = useModalAccessibility<HTMLDivElement>(open, onClose);

  if (!activeKey) return null;

  const meta = REFERENCE_META[activeKey];
  const HeaderIcon = meta.Icon;

  return (
    <div
      ref={dialogRef}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-label={meta.title}
      className="fixed inset-0 z-[70] w-screen h-dvh bg-[var(--p-bg)] text-[var(--p-text)] flex flex-col overflow-hidden focus:outline-none"
    >
      <header className="shrink-0 bg-[var(--p-surface-card)] border-b border-[var(--p-border)] px-4 sm:px-8 py-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-[var(--p-surface-container)] text-[var(--p-primary-text)] flex items-center justify-center shrink-0">
            <HeaderIcon className="w-4 h-4" aria-hidden={true} />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm sm:text-base font-extrabold text-[var(--p-text)] truncate">
              {meta.title}
            </h2>
            <p className="text-[11px] text-[var(--p-text-muted)] truncate">
              {meta.subtitle}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--p-primary)] hover:bg-[var(--p-primary-hover)] text-[var(--p-on-primary)] px-4 h-9 text-xs font-bold shrink-0 transition-colors"
        >
          <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>بازگشت</span>
        </button>
      </header>

      <div className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-8 py-6">
        <article className="max-w-4xl mx-auto rounded-2xl border border-[var(--p-border)] bg-[var(--p-surface-card)] p-5 sm:p-8 space-y-5 text-sm sm:text-[15px] leading-8 text-[var(--p-text)] text-justify">
          {activeKey === 'article244' && (
            <>
              <p className="font-semibold">{ARTICLE_244_INTRO}</p>

              <div className="space-y-3 rounded-xl bg-[var(--p-surface-low)] border border-[var(--p-border)] p-4 sm:p-5">
                {ARTICLE_244_CLAUSES.map((clause) => (
                  <p key={clause}>{clause}</p>
                ))}
              </div>

              <div className="space-y-4 pt-2 border-t border-[var(--p-border)]">
                {ARTICLE_244_NOTES.map((note) => (
                  <section key={note.title} className="space-y-1">
                    <p>
                      <strong className="font-extrabold text-[var(--p-primary-text)]">
                        {note.title}-
                      </strong>{' '}
                      {note.text}
                    </p>
                  </section>
                ))}
              </div>
            </>
          )}

          {activeKey === 'authorized' && (
            <>
              <h3 className="text-base sm:text-lg font-extrabold text-[var(--p-text)]">
                افراد مجاز و مدارک احراز هویت (سمت قانونی)
              </h3>
              <p>
                فقط افراد دارای سمت قانونی (طبق بند ۹ دستورالعمل دادرسی مالیاتی) حق ورود به جلسه و دفاع را دارند:
              </p>
              <ul className="space-y-3 rounded-xl bg-[var(--p-surface-low)] border border-[var(--p-border)] p-4 sm:p-5 list-disc list-inside">
                <li>
                  <strong className="font-bold">اشخاص حقیقی.</strong> ارائه اصل کارت ملی و برگه دعوت‌نامه هیئت.
                </li>
                <li>
                  <strong className="font-bold">اشخاص حقوقی (شرکت‌ها).</strong> حضور صاحبان امضای مجاز به همراه تصویر آخرین روزنامه رسمی و کارت ملی.
                </li>
                <li>
                  <strong className="font-bold">وکیل دادگستری یا مشاور رسمی مالیاتی.</strong> ارائه وکالت‌نامه رسمی یا کارت عضویت معتبر جامعه مشاوران رسمی مالیاتی.
                </li>
                <li>
                  <strong className="font-bold">کارمند حقوق‌بگیر شرکت.</strong> ارائه معرفی‌نامه رسمی از طرف شرکت با مهر و امضای مجاز (که به تأیید واحد مالیاتی مربوطه رسیده باشد) به همراه مدارک هویتی و فیش حقوقی یا لیست بیمه.
                </li>
              </ul>
            </>
          )}

          {activeKey === 'taxpayer_obligations' && (
            <>
              <section className="space-y-3">
                <h3 className="text-base sm:text-lg font-extrabold text-[var(--p-text)]">
                  مدارک و مستندات دفاعی در روز جلسه
                </h3>
                <p>
                  صرفِ ادعای بالا بودن مالیات در هیئت پذیرفته نیست و دفاع باید مستند باشد:
                </p>
                <ul className="space-y-3 rounded-xl bg-[var(--p-surface-low)] border border-[var(--p-border)] p-4 sm:p-5 list-disc list-inside">
                  <li>
                    <strong className="font-bold">لایحه دفاعیه منظم.</strong> متنی کوتاه، مستند به مواد قانونی و بخشنامه‌ها که به صورت موردی به ایرادات برگ تشخیص پاسخ دهد.
                  </li>
                  <li>
                    <strong className="font-bold">اسناد و مدارک مثبته.</strong> دفاتر قانونی، صورت‌حساب‌های معتبر، قراردادها، اسناد بانکی (برای شفاف‌سازی واریزی‌ها) و مستندات هزینه‌ها به تفکیک موضوع اعتراض.
                  </li>
                  <li>
                    <strong className="font-bold">سوابق ابلاغ و اعتراض.</strong> تصویر برگ تشخیص، برگ دعوت به هیئت و رسید ثبت اعتراض در مهلت مقرر.
                  </li>
                </ul>
              </section>

              <section className="space-y-3 pt-4 border-t border-[var(--p-border)]">
                <h3 className="text-base sm:text-lg font-extrabold text-[var(--p-text)]">
                  ۴. الزامات و حقوق حین برگزاری جلسه
                </h3>
                <ul className="space-y-3 rounded-xl bg-[var(--p-surface-low)] border border-[var(--p-border)] p-4 sm:p-5 list-disc list-inside">
                  <li>
                    <strong className="font-bold">حضور به‌موقع.</strong> عدم حضور مودی یا نماینده او مانع از تشکیل جلسه و صدور رأی نخواهد شد (تبصره ماده ۲۴۶).
                  </li>
                  <li>
                    <strong className="font-bold">ثبت اظهارات در صورت‌جلسه.</strong> طبق تبصره ۲ ماده ۲۴۴، مودی مجاز به دفاع کتبی و شفاهی کامل است؛ حتماً دقت کنید که خلاصه دفاعیات شفاهی شما در صورت‌جلسه قید شود و پیش از امضا، متن آن را بخوانید.
                  </li>
                </ul>
              </section>
            </>
          )}

          {activeKey === 'authority_obligations' && (
            <>
              <section className="space-y-3">
                <h3 className="text-base sm:text-lg font-extrabold text-[var(--p-text)]">
                  شرح ماده ۲۴۶ قانون مالیات‌های مستقیم
                </h3>
                <div className="space-y-3 rounded-xl bg-[var(--p-surface-low)] border border-[var(--p-border)] p-4 sm:p-5">
                  <p>
                    وقت رسیدگی هیأت حل اختلاف مالیاتی در مورد هر پرونده، جهت حضور مؤدی یا نماینده مؤدی و نیز اعزام نماینده اداره امور مالیاتی باید به آنها ابلاغ گردد. فاصله تاریخ ابلاغ و روز تشکیل جلسه هیأت نباید کمتر از ده روز باشد مگر به درخواست مؤدی و موافقت واحد مربوط.
                  </p>
                  <p>
                    <strong className="font-extrabold text-[var(--p-primary-text)]">
                      تبصره–
                    </strong>{' '}
                    عدم حضور مؤدی یا نماینده مؤدی و نیز نماینده اداره امور مالیاتی مربوط مانع از رسیدگی هیأت و صدور رأی نخواهد بود.
                  </p>
                </div>
              </section>

              <section className="space-y-3 pt-2 border-t border-[var(--p-border)]">
                <p className="font-bold text-[var(--p-text)]">
                  این ماده سه نکته کلیدی را مطرح می‌کند:
                </p>
                <div className="space-y-3">
                  <p>
                    <strong className="font-bold text-[var(--p-primary-text)]">
                      ابلاغ وقت رسیدگی:
                    </strong>{' '}
                    هیئت حل اختلاف مالیاتی موظف است زمان تشکیل جلسه را هم به مودی (یا نماینده‌اش) و هم به نماینده اداره امور مالیاتی ابلاغ کند. این ابلاغ، پایه و اساس رعایت حقوق دفاعی طرفین است.
                  </p>
                  <p>
                    <strong className="font-bold text-[var(--p-primary-text)]">
                      مهلت قانونی ۱۰ روزه:
                    </strong>{' '}
                    فاصله بین تاریخ ابلاغ و روز تشکیل جلسه هیئت، نباید کمتر از ده روز باشد. این مهلت به شما فرصت می‌دهد تا مدارک لازم را جمع‌آوری کرده و آماده دفاع از پرونده خود شوید. تنها در صورتی که خودتان درخواست کنید و واحد مربوطه موافقت کند، این مهلت می‌تواند کمتر باشد.
                  </p>
                  <p>
                    <strong className="font-bold text-[var(--p-primary-text)]">
                      تفاوت حضور یا عدم حضور:
                    </strong>{' '}
                    نکته بسیار مهم اینجاست که عدم حضور مودی (یا نماینده‌اش) و یا نماینده اداره امور مالیاتی، مانع از رسیدگی هیئت و صدور رأی نخواهد بود. این بدان معناست که هیئت، حتی در غیاب یکی از طرفین، به کار خود ادامه می‌دهد.
                  </p>
                </div>
              </section>
            </>
          )}

          {activeKey === 'art238_law' && (
            <>
              <div className="space-y-4 rounded-xl bg-[var(--p-surface-low)] border border-[var(--p-border)] p-4 sm:p-5">
                <p className="font-semibold">
                  ماده ۲۳۸– در مواردی که برگ تشخیص مالیات صادر و به مؤدی ابلاغ می‌شود، چنانچه مؤدی نسبت به آن معترض باشد می‌تواند ظرف سی روز از تاریخ ابلاغ شخصاً یا به وسیله وکیل تام‌الاختیار خود با ارائه دلایل و اسناد و مدارک کتباً از اداره امور مالیاتی تقاضای رسیدگی مجدد نماید.
                </p>
                <p>
                  مسئول/ مسئولان مربوط که از طرف سازمان امور مالیاتی مشخص می‌شوند، موظفند پس از ثبت درخواست مؤدی و ظرف مهلتی که بیش از چهل و پنج روز از تاریخ ثبت درخواست نباشد به موضوع رسیدگی و در صورتی که دلایل و اسناد و مدارک ابرازشده را برای رد مندرجات برگ تشخیص کافی دانستند، آن را رد و در صورتی که دلایل و اسناد و مدارک ابرازی را مؤثر در تعدیل درآمد تشخیص دهند موارد تعدیل درآمد مشمول مالیات را مشخص نمایند. چنانچه مؤدی نظر مسئول/ مسئولان مربوط در تعدیل درآمد مشمول مالیات را قبول نماید درآمد مشمول مالیات تعدیل‌شده، قطعی است. در غیر این صورت برای رسیدگی به مابه‌التفاوت تا مبلغ مورد اعتراض مؤدی، موضوع به هیأت حل اختلاف مالیاتی ارجاع می‌شود. همچنین هرگاه دلایل و اسناد و مدارک ابرازی مؤدی را برای رد برگ تشخیص یا تعدیل درآمد مؤثر تشخیص ندهند باید موضوع را مستدلاً در پرونده منعکس و مراتب را برای رسیدگی به هیأت حل اختلاف مالیاتی ارجاع نمایند.
                </p>
              </div>

              <div className="space-y-3 pt-2 border-t border-[var(--p-border)]">
                <p>
                  <strong className="font-extrabold text-[var(--p-primary-text)]">
                    تبصره ۱-
                  </strong>{' '}
                  دستورالعمل اجرائی این ماده با پیشنهاد سازمان امور مالیاتی به تصویب وزیر امور اقتصادی و دارایی می‌رسد.
                </p>
                <p>
                  <strong className="font-extrabold text-[var(--p-primary-text)]">
                    تبصره ۲-
                  </strong>{' '}
                  در مواردی که مؤدی اطلاعات مربوطه را از طریق سامانه مؤدیان اظهار کرده باشد، مطابق احکام قانون سامانه مؤدیان و پایانه‌های فروشگاهی رفتار خواهد شد.
                </p>
              </div>
            </>
          )}

          {activeKey === 'art238_authorized' && (
            <>
              <p>
                بر اساس نص ماده ۲۳۸ قانون مالیات‌های مستقیم و دستورالعمل اجرایی آن، افراد مجاز برای حضور و اقدام (به‌ویژه توافق و قطعی کردن پرونده) در جلسه رسیدگی مجدد عبارت‌اند از:
              </p>
              <ul className="space-y-3 rounded-xl bg-[var(--p-surface-low)] border border-[var(--p-border)] p-4 sm:p-5 list-disc list-inside">
                <li>
                  شخص مودی (در پرونده‌های اشخاص حقیقی، با ارائه اصل کارت ملی).
                </li>
                <li>
                  صاحبان امضای مجاز شرکت (در پرونده‌های اشخاص حقوقی، مطابق آخرین آگهی روزنامه رسمی و با ارائه کارت ملی).
                </li>
                <li>
                  وکیل تام‌الاختیار (هر فردی که دارای وکالت‌نامه رسمی محضری باشد و در متن وکالت‌نامه صراحتاً «اختیار توافق و مصالحه در اجرای ماده ۲۳۸» قید شده باشد).
                </li>
                <li>
                  نمایندگان قانونی در موارد خاص (مانند وراث با گواهی انحصار وراثت، ولی قهری، قیم، یا مدیر تصفیه).
                </li>
              </ul>
              <p className="rounded-xl border border-[var(--p-warning)]/40 bg-[var(--p-warning-bg)] p-4 text-[var(--p-warning-text)]">
                <strong className="font-extrabold">نکته مهم:</strong> کارمندان شرکت یا مشاوران مالیاتی صرفاً با «معرفی‌نامه» یا «قرارداد مشاوره» (بدون وکالت‌نامه محضری دارای حق توافق) اجازه امضای توافق‌نامه ماده ۲۳۸ را ندارند.
              </p>
            </>
          )}

          {activeKey === 'art238_taxpayer' && (
            <>
              <section className="space-y-3">
                <h3 className="text-base sm:text-lg font-extrabold text-[var(--p-text)]">
                  ۱. کنترل اولیه برگ تشخیص و نحوه ابلاغ (گام صفر)
                </h3>
                <ul className="space-y-3 rounded-xl bg-[var(--p-surface-low)] border border-[var(--p-border)] p-4 sm:p-5 list-disc list-inside">
                  <li>
                    <strong className="font-bold">بررسی تاریخ و نوع ابلاغ.</strong> مودی باید بلافاصله تاریخ بارگذاری برگ تشخیص در درگاه ملی خدمات مالیاتی (
                    <span dir="ltr" className="font-mono-num">
                      my.tax.gov.ir
                    </span>
                    ) یا ابلاغ فیزیکی را ثبت کند. مهلت ۳۰ روزه از همین تاریخ محاسبه می‌شود.
                  </li>
                  <li>
                    <strong className="font-bold">مطالعه گزارش رسیدگی.</strong> دریافت و بررسی دقیق «گزارش رسیدگی» ممیز مالیاتی از سامانه، برای فهمیدن اینکه مالیات بر چه اساسی (علی‌الرأس، تراکنش بانکی، رد دفاتر یا برگشت هزینه) تشخیص داده شده است.
                  </li>
                </ul>
              </section>

              <section className="space-y-3 pt-4 border-t border-[var(--p-border)]">
                <h3 className="text-base sm:text-lg font-extrabold text-[var(--p-text)]">
                  ۲. انتخاب یکی از سه مسیر قانونی (ظرف ۳۰ روز)
                </h3>
                <p>
                  مودی موظف است در مهلت مقرر، تکلیف پرونده را روشن کند؛ در غیر این صورت (سکوت مودی)، طبق ماده ۲۳۹ ق.م.م برگ تشخیص قطعی شده و وارد مرحله اجرائیات (مسدودی حساب و ممنوع‌الخروجی) می‌شود. سه مسیر پیش‌رو عبارت‌اند از:
                </p>
                <ul className="space-y-3 rounded-xl bg-[var(--p-surface-low)] border border-[var(--p-border)] p-4 sm:p-5 list-disc list-inside">
                  <li>
                    <strong className="font-bold">مسیر اول: قبول برگ تشخیص و پرداخت (یا تقسیط).</strong> اگر مالیات را منطقی می‌دانید، ظرف ۳۰ روز آن را پرداخت کنید یا درخواست تقسیط بدهید. با این کار پرونده قطعی می‌شود و می‌توانید از حداکثر بخشودگی جرایم استفاده کنید.
                  </li>
                  <li className="space-y-2">
                    <span>
                      <strong className="font-bold">مسیر دوم: ثبت اعتراض و درخواست رسیدگی مجدد (ماده ۲۳۸).</strong> اگر به مالیات معترض هستید، باید ظرف ۳۰ روز از طریق درگاه ملی خدمات مالیاتی اعتراض خود را ثبت کنید. الزامات این مرحله:
                    </span>
                    <ul className="pr-5 space-y-1.5 list-[circle] list-inside">
                      <li>
                        قید کردن تمام موارد و بندهای مورد اعتراض (مواردی که اینجا ننویسید در هیئت بررسی نمی‌شود).
                      </li>
                      <li>
                        تعیین هم‌زمان مرجع نماینده هیئت (بند ۳ ماده ۲۴۴، مثل جامعه حسابداران رسمی یا اتاق بازرگانی) برای روز مبادا که پرونده به هیئت برود.
                      </li>
                      <li>
                        بارگذاری اسناد و مدارک مثبته و پیگیری حضور در جلسه توافق با مسئول مربوطه (در بازه ۴۵ روزه).
                      </li>
                    </ul>
                  </li>
                  <li>
                    <strong className="font-bold">مسیر سوم: اعتراض مستقیم به هیئت حل اختلاف (در موارد ابلاغ قانونی).</strong> اگر برگ تشخیص به دست مودی نرسیده باشد و «ابلاغ قانونی» (مثلاً الصاق به محل یا ابلاغ به بستگان) انجام شده باشد و مودی در مهلت ۳۰ روزه بی‌اطلاع بوده و اعتراض نکرده باشد، برگ تشخیص قطعی می‌شود؛ اما طبق تبصره ماده ۲۳۹، این قطعی شدن به منزله اعتراض تلقی شده و پرونده مستقیماً به هیئت حل اختلاف مالیاتی (ماده ۲۴۴) ارجاع می‌شود. در این حالت، مودی ملزم است با دریافت دعوت‌نامه، خود را برای حضور در هیئت بدوی آماده کند.
                  </li>
                </ul>
              </section>

              <section className="space-y-3 pt-4 border-t border-[var(--p-border)]">
                <h3 className="text-base sm:text-lg font-extrabold text-[var(--p-text)]">
                  ۳. الزامات مهم حین پیگیری
                </h3>
                <ul className="space-y-3 rounded-xl bg-[var(--p-surface-low)] border border-[var(--p-border)] p-4 sm:p-5 list-disc list-inside">
                  <li>
                    <strong className="font-bold">جمع‌آوری و دسته‌بندی مستندات.</strong> تا پیش از جلسه توافق ماده ۲۳۸ یا هیئت، مودی باید فاکتورها، قراردادها، پرینت‌های بانکی (با شرح واریزی‌ها) و دفاتر قانونی را دقیقاً متناسب با ایرادات ممیز آماده کند.
                  </li>
                  <li>
                    <strong className="font-bold">رعایت سمت قانونی در پیگیری‌ها.</strong> اگر خود مودی (یا مدیرعامل در شرکت‌ها) پیگیر پرونده نیست، فرد جایگزین حتماً باید وکالت‌نامه رسمی تام‌الاختیار یا معرفی‌نامه معتبر (با شرایط قانونی) داشته باشد؛ در غیر این صورت مسئول ماده ۲۳۸ اجازه توافق با او را نخواهد داشت.
                  </li>
                </ul>
              </section>
            </>
          )}

          {activeKey === 'art238_authority' && (
            <>
              <section className="space-y-3">
                <h3 className="text-base sm:text-lg font-extrabold text-[var(--p-text)]">
                  الزامات در مرحله توافق و رسیدگی مجدد (ماده ۲۳۸)
                </h3>
                <ul className="space-y-3 rounded-xl bg-[var(--p-surface-low)] border border-[var(--p-border)] p-4 sm:p-5 list-disc list-inside">
                  <li>
                    <strong className="font-bold">رعایت مهلت ۴۵ روزه.</strong> مسئولان مربوط در سازمان مکلفند حداکثر ظرف ۴۵ روز از تاریخ ثبت اعتراض مودی، به اسناد و مدارک رسیدگی و تصمیم‌گیری کنند.
                  </li>
                  <li>
                    <strong className="font-bold">دعوت و استماع دفاعیات مودی.</strong> مسئول رسیدگی باید مدارک ابرازی مودی را بررسی کرده و در صورت کفایت، برگ تشخیص را رد یا تعدیل کند.
                  </li>
                  <li>
                    <strong className="font-bold">انعکاس مستدل دلایل رد در پرونده.</strong> طبق نص صریح ماده ۲۳۸، اگر مسئول مربوطه مدارک مودی را نپذیرد، حق ندارد صرفاً به نوشتن عبارت کلی «مدارک کافی نیست» بسنده کند؛ بلکه ملزم است دلایل رد مدارک را به‌صورت مستدل در پرونده بنویسد و سپس آن را به هیئت حل اختلاف ارجاع دهد.
                  </li>
                </ul>
              </section>
            </>
          )}

          {activeKey === 'art247_law' && (
            <>
              <p className="font-semibold rounded-xl bg-[var(--p-surface-low)] border border-[var(--p-border)] p-4 sm:p-5">
                ماده ۲۴۷- آراء هیأت‌های حل اختلاف مالیاتی بدوی قطعی و لازم‌الاجراء است. مگر اینکه ظرف مدت بیست روز از تاریخ ابلاغ رأی بر اساس ماده (۲۰۳) این قانون و تبصره‌های آن به مؤدی، از طرف مأموران مالیاتی مربوط یا مؤدیان مورد اعتراض کتبی قرار گیرد که در این صورت پرونده جهت رسیدگی به هیأت حل اختلاف مالیاتی تجدید نظر احاله خواهد شد. رأی هیأت حل اختلاف مالیاتی تجدید نظر قطعی و لازم‌الاجراء می‌باشد.
              </p>

              <div className="space-y-4 pt-2 border-t border-[var(--p-border)]">
                <p>
                  <strong className="font-extrabold text-[var(--p-primary-text)]">
                    تبصره ۱-
                  </strong>{' '}
                  مؤدی مالیاتی مکلف است مقدار مالیات مورد قبول را پرداخت و نسبت به مازاد بر آن اعتراض خود را در مدت مقرر تسلیم کند.
                </p>
                <p>
                  <strong className="font-extrabold text-[var(--p-primary-text)]">
                    تبصره ۲-
                  </strong>{' '}
                  نمایندگان عضو هیأت‌های حل اختلاف مالیاتی نباید قبلاً نسبت به موضوع مطروحه اظهار نظر داشته یا رأی داده باشند.
                </p>
                <p>
                  <strong className="font-extrabold text-[var(--p-primary-text)]">
                    تبصره ۳-
                  </strong>{' '}
                  در صورتی که رأی صادره هیأت بدوی از سوی یکی از طرفین مورد اعتراض تجدید نظر خواهی قرار گرفته باشد در مرحله تجدید نظر فقط به ادعای آن طرف رسیدگی و رأی صادر خواهد شد.
                </p>
                <p>
                  <strong className="font-extrabold text-[var(--p-primary-text)]">
                    تبصره ۴-
                  </strong>{' '}
                  آراء قطعی هیأت‌های حل اختلاف مالیاتی به استثناء مواردی که رأی هیأت حل اختلاف مالیاتی بدوی با عدم اعتراض مؤدی یا مأمور مالیاتی مربوط قطعیت می‌یابد برابر مقررات ماده (۲۵۱) این قانون قابل شکایت و رسیدگی در شورای عالی مالیاتی خواهد بود.
                </p>
                <p>
                  <strong className="font-extrabold text-[var(--p-primary-text)]">
                    تبصره ۵-
                  </strong>{' '}
                  سازمان امور مالیاتی کشور اجازه دارد شکایت کتبی مؤدیان مالیاتی از آراء هیأت‌های حل اختلاف مالیاتی صادره تا تاریخ تصویب این ماده که در مهلت قانونی به مرجع مالیاتی ذی‌ربط تسلیم شده است را یک بار به هیأت‌های حل اختلاف مالیاتی تجدید نظر به منظور رسیدگی و صدور رأی مقتضی احاله نماید.
                </p>
                <p>
                  <strong className="font-extrabold text-[var(--p-primary-text)]">
                    تبصره ۶-
                  </strong>{' '}
                  در مواردی که شکایت مؤدیان مالیاتی از آراء هیأت‌های بدوی از طرف هیأت حل اختلاف مالیاتی تجدید نظر رد شود و همچنین شکایت از آراء هیأت‌های تجدید نظر از طرف شعب شورای عالی مالیاتی مردود اعلام شود، برای هر مرحله معادل یک درصد (۱٪) تفاوت مالیات موضوع رأی مورد شکایت و مالیات ابرازی مؤدی در اظهارنامه تسلیمی، هزینه رسیدگی تعلق می‌گیرد که مؤدی مکلف به پرداخت آن خواهد بود.
                </p>
              </div>
            </>
          )}

          {activeKey === 'art247_authorized' && (
            <>
              <p>
                افراد مجاز برای ثبت اعتراض و حضور در جلسه هیئت حل اختلاف مالیاتی تجدیدنظر (مطابق ماده ۲۴۷ و دستورالعمل دادرسی مالیاتی) عبارت‌اند از:
              </p>
              <ul className="space-y-3 rounded-xl bg-[var(--p-surface-low)] border border-[var(--p-border)] p-4 sm:p-5 list-disc list-inside">
                <li>
                  <strong className="font-bold">شخص مودی (حقیقی):</strong> با ارائه اصل کارت ملی و دعوت‌نامه جلسه.
                </li>
                <li>
                  <strong className="font-bold">صاحبان امضای مجاز (اشخاص حقوقی):</strong> با ارائه اصل کارت ملی و تصویر آخرین آگهی روزنامه رسمی شرکت.
                </li>
                <li>
                  <strong className="font-bold">وکیل رسمی:</strong> دارای وکالت‌نامه رسمی محضری با ذکر صریح اختیار «حضور و دفاع در هیئت‌های حل اختلاف مالیاتی».
                </li>
                <li>
                  <strong className="font-bold">کارمند حقوق‌بگیر شرکت:</strong> با ارائه معرفی‌نامه رسمی دارای مهر و امضای مجاز شرکت (تأییدشده توسط اداره امور مالیاتی ذی‌ربط) به همراه مدارک هویتی.
                </li>
                <li>
                  <strong className="font-bold">مشاوران رسمی مالیاتی / حسابداران رسمی:</strong> با ارائه قرارداد معتبر مشاوره مالیاتی یا وکالت‌نامه رسمی و کارت عضویت معتبر.
                </li>
                <li>
                  <strong className="font-bold">نمایندگان قانونی در موارد خاص:</strong> وراث قانونی (با ارائه گواهی انحصار وراثت)، ولی قهری، قیم، یا مدیر تصفیه.
                </li>
                <li>
                  <strong className="font-bold">نماینده اداره امور مالیاتی:</strong> در مواردی که مأمور مالیاتی مربوطه به رأی بدوی اعتراض کرده باشد.
                </li>
              </ul>
              <p className="rounded-xl border border-[var(--p-warning)]/40 bg-[var(--p-warning-bg)] p-4 text-[var(--p-warning-text)]">
                <strong className="font-extrabold">توجه:</strong> کارمندان وزارت اقتصاد، سازمان امور مالیاتی و اعضای هیئت‌ها مجاز به حضور به عنوان نماینده یا وکیل مودی نیستند.
              </p>
            </>
          )}

          {activeKey === 'art247_taxpayer' && (
            <ul className="space-y-3 rounded-xl bg-[var(--p-surface-low)] border border-[var(--p-border)] p-4 sm:p-5 list-disc list-inside">
              <li>
                <strong className="font-bold">رعایت مهلت ۲۰ روزه اعتراض:</strong> ثبت سیستمی اعتراض به رأی هیئت بدوی حداکثر ظرف ۲۰ روز از تاریخ ابلاغ رأی (در صورت گذشت مهلت، رأی قطعی شده و حق ورود به تجدیدنظر و شورای عالی مالیاتی از بین می‌رود).
              </li>
              <li>
                <strong className="font-bold">پرداخت مالیات مورد قبول:</strong> واریز مبلغ مالیاتی که در رأی بدوی مورد پذیرش مودی است، هم‌زمان با ثبت اعتراض نسبت به مازاد آن (تبصره ۱ ماده ۲۴۷).
              </li>
              <li>
                <strong className="font-bold">محدودیت به موارد اعتراض قبلی:</strong> مودی مجاز به طرح موضوعات و ادعاهای جدیدی که در اعتراض اولیه (ماده ۲۳۸) و هیئت بدوی مطرح نشده‌اند، نیست و باید صرفاً روی موارد اختلافی باقیمانده متمرکز شود.
              </li>
              <li>
                <strong className="font-bold">مطالعه پرونده قبل از جلسه:</strong> بررسی گزارش‌ها، نظرات کارشناسی و مستندات پرونده حداقل یک هفته قبل از تشکیل جلسه تجدیدنظر.
              </li>
              <li>
                <strong className="font-bold">تنظیم لایحه دفاعیه مستند:</strong> ارائه لایحه کوتاه، دقیق و مستند به قوانین و بخشنامه‌ها (به‌ویژه استناد به «نظر اقلیت» در صورت درج در متن رأی بدوی).
              </li>
              <li>
                <strong className="font-bold">توجه به هزینه رسیدگی ۱ درصدی:</strong> در صورت رد کامل اعتراض مودی در هیئت تجدیدنظر، جریمه‌ای معادل ۱٪ مابه‌التفاوت مالیات مورد شکایت و مالیات ابرازی اظهارنامه به مودی تعلق می‌گیرد.
              </li>
            </ul>
          )}

          {activeKey === 'art247_authority' && (
            <ul className="space-y-3 rounded-xl bg-[var(--p-surface-low)] border border-[var(--p-border)] p-4 sm:p-5 list-disc list-inside">
              <li>
                <strong className="font-bold">عدم افزایش مالیات (در صورت اعتراض صرفِ مودی):</strong> اگر فقط مودی معترض باشد (و اداره مالیات اعتراض نکرده باشد)، هیئت تجدیدنظر به هیچ عنوان مجاز به افزایش مبلغ مالیات نسبت به رأی هیئت بدوی نیست (تبصره ۳).
              </li>
              <li>
                <strong className="font-bold">تضمین بی‌طرفی و عدم سابقه رأی اعضا:</strong> هیئت تجدیدنظر باید از اعضای کاملاً جدید تشکیل شود و هیچ‌یک از اعضا نباید در مراحل قبلی همین پرونده (تشخیص، توافق ۲۳۸ یا هیئت بدوی) اظهارنظر یا رأی داده باشند (تبصره ۲).
              </li>
              <li>
                <strong className="font-bold">انتخاب تصادفی اعضا و رسمیت جلسه:</strong> تعیین اعضای هیئت به‌صورت تصادفی در سامانه انجام شده و جلسه تنها با حضور هر ۳ عضو (نماینده سازمان، قاضی/حقوق‌دان و نماینده مراجع بند ۳) رسمیت می‌یابد.
              </li>
              <li>
                <strong className="font-bold">دسترسی به پرونده (حداقل یک هفته قبل):</strong> فراهم کردن دسترسی کامل مودی (یا نماینده او) و اعضای هیئت به تمام مندرجات پرونده حداقل یک هفته پیش از جلسه.
              </li>
              <li>
                <strong className="font-bold">رعایت مهلت ۱۰ روزه ابلاغ دعوت‌نامه:</strong> فاصله بین تاریخ ابلاغ دعوت‌نامه جلسه تجدیدنظر تا روز برگزاری جلسه نباید کمتر از ۱۰ روز باشد.
              </li>
              <li>
                <strong className="font-bold">انشای به‌موقع رأی و درج نظر اقلیت:</strong> صدور رأی مستدل ظرف حداکثر ۳ روز کاری پس از جلسه توسط عضو حقوق‌دان، امضای هر ۳ عضو و ثبت اجباری نظر اقلیت در متن رأی در صورت وجود اختلاف نظر.
              </li>
            </ul>
          )}

          {activeKey === 'art251_law' && (
            <>
              <div className="space-y-3 rounded-xl bg-[var(--p-surface-low)] border border-[var(--p-border)] p-4 sm:p-5">
                <h3 className="text-base sm:text-lg font-extrabold text-[var(--p-text)]">
                  ماده ۲۵۱ قانون مالیات‌های مستقیم (اصلاحی ۱۴۰۰):
                </h3>
                <p className="font-semibold">
                  مؤدی یا دادستان انتظامی مالیاتی می‌توانند ظرف دو ماه از تاریخ ابلاغ رأی قطعی هیأت حل اختلاف مالیاتی تجدیدنظر، به استناد عدم رعایت قوانین و مقررات موضوعه یا نقص رسیدگی، با اعلام دلایل کافی به شورای عالی مالیاتی اعتراض نموده و تجدید رسیدگی را درخواست کنند.
                </p>
              </div>
              <ul className="space-y-3 rounded-xl bg-[var(--p-surface-low)] border border-[var(--p-border)] p-4 sm:p-5 list-disc list-inside">
                <li>
                  <strong className="font-bold">ماده ۲۵۳ ق.م.م:</strong> تاریخ ورود شکایت به دفتر شورای عالی مالیاتی یا تاریخ پست سفارشی (یا ثبت در سامانه الکترونیکی)، تاریخ تسلیم محسوب می‌گردد.
                </li>
                <li>
                  <strong className="font-bold">ماده ۲۵۶ ق.م.م:</strong> شعبه شورای عالی مالیاتی بدون ورود به ماهیت امر، صرفاً از لحاظ رعایت تشریفات و کامل بودن رسیدگی‌های قانونی و مطابقت مورد با قوانین و مقررات موضوعه به موضوع رسیدگی و مستنداً به جهات و اسباب و دلایل قانونی، رأی مقتضی بر نقض آراء هیأت‌های حل اختلاف مالیاتی و یا رد شکایت مزبور صادر می‌نماید.
                </li>
              </ul>
            </>
          )}

          {activeKey === 'art251_authorized' && (
            <>
              <p>
                با توجه به اینکه رسیدگی در شعب شورای عالی مالیاتی غیرحضوری است و صرفاً از طریق ارسال دادخواست و مدارک انجام می‌شود، افراد مجاز برای تنظیم، امضا و تسلیم شکوائیه عبارت‌اند از:
              </p>
              <ul className="space-y-3 rounded-xl bg-[var(--p-surface-low)] border border-[var(--p-border)] p-4 sm:p-5 list-disc list-inside">
                <li>
                  <strong className="font-bold">شخص مودی (حقیقی).</strong> با امضای شخص مودی و پیوست تصویر کارت ملی.
                </li>
                <li>
                  <strong className="font-bold">صاحبان امضای مجاز (اشخاص حقوقی).</strong> با مهر شرکت و امضای صاحبان امضای مجاز مطابق آخرین آگهی روزنامه رسمی.
                </li>
                <li>
                  <strong className="font-bold">وکیل رسمی.</strong> دارای وکالت‌نامه رسمی محضری که در متن آن اختیار «طرح شکایت و پیگیری در شورای عالی مالیاتی» قید شده باشد.
                </li>
                <li>
                  <strong className="font-bold">نمایندگان قانونی در موارد خاص.</strong> وراث (با گواهی انحصار وراثت)، ولی قهری، قیم یا مدیر تصفیه.
                </li>
                <li>
                  <strong className="font-bold">دادستان انتظامی مالیاتی.</strong> در مواردی که شکایت از سوی سازمان امور مالیاتی مطرح شود.
                </li>
              </ul>
            </>
          )}

          {activeKey === 'art251_taxpayer' && (
            <ul className="space-y-3 rounded-xl bg-[var(--p-surface-low)] border border-[var(--p-border)] p-4 sm:p-5 list-disc list-inside">
              <li>
                <strong className="font-bold">رعایت مهلت ۲ ماهه.</strong> ثبت سیستمی یا ارسال شکوائیه حداکثر ظرف ۲ ماه از تاریخ ابلاغ رأی قطعی هیئت تجدیدنظر.
              </li>
              <li>
                <strong className="font-bold">مشروط به طی شدن مرحله تجدیدنظر.</strong> فقط آرای هیئت تجدیدنظر قابل طرح در شورای عالی مالیاتی است؛ اگر رأی بدوی به دلیل عدم اعتراض قطعی شده باشد، امکان شکایت در این مرجع وجود ندارد (تبصره ۴ ماده ۲۴۷).
              </li>
              <li>
                <strong className="font-bold">تمرکز صرف بر ایرادات شکلی و نقض قانون.</strong> به دلیل غیرحضوری بودن و عدم ورود شورا به ماهیت و ارقام، مودی باید در لایحه مکتوب دقیقاً مواد قانونی نقض‌شده یا نواقص رسیدگی هیئت را مستندسازی و ارسال کند.
              </li>
              <li>
                <strong className="font-bold">تکمیل فرم دادخواست و پرداخت هزینه.</strong> تنظیم شکوائیه در چارچوب قانونی و پرداخت هزینه دادرسی مربوطه.
              </li>
              <li>
                <strong className="font-bold">سپردن وثیقه برای توقف اجرا (ماده ۲۵۹).</strong> شکایت به شورا مانع وصول مالیات نیست؛ مگر اینکه مودی معادل مالیات مورد رأی، وجه نقد، ضمانت‌نامه بانکی یا وثیقه ملکی بسپارد تا عملیات اجرایی متوقف شود.
              </li>
              <li>
                <strong className="font-bold">هزینه رسیدگی ۱ درصدی.</strong> در صورت رد کامل شکایت مودی توسط شعبه شورا، جریمه‌ای معادل ۱٪ تفاوت مالیات مورد شکایت و مالیات ابرازی اظهارنامه به مودی تعلق می‌گیرد (تبصره ۶ ماده ۲۴۷).
              </li>
            </ul>
          )}

          {activeKey === 'art251_authority' && (
            <ul className="space-y-3 rounded-xl bg-[var(--p-surface-low)] border border-[var(--p-border)] p-4 sm:p-5 list-disc list-inside">
              <li>
                <strong className="font-bold">رسیدگی غیرحضوری و شکلی (ماده ۲۵۶).</strong> شعب سه‌نفره شورای عالی مالیاتی مکلفند پرونده و مدارک ارسالی را بدون ورود به ماهیت و محاسبات مالیاتی، صرفاً از نظر انطباق با قوانین و تشریفات دادرسی بررسی کنند.
              </li>
              <li>
                <strong className="font-bold">عدم سابقه رأی اعضای شعبه.</strong> اعضای شعبه رسیدگی‌کننده نباید در مراحل قبلی همین پرونده (تشخیص یا هیئت‌های حل اختلاف) اظهارنظر یا رأی داده باشند.
              </li>
              <li>
                <strong className="font-bold">ارجاع به هیئت هم‌عرض در صورت نقض (ماده ۲۵۷).</strong> اگر شعبه شورا رأی هیئت تجدیدنظر را نقض کند، پرونده برای رسیدگی مجدد به هیئت حل اختلاف مالیاتی دیگری (هم‌عرض) ارجاع می‌شود که ملزم به تبعیت از نظر قانونی شورای عالی مالیاتی است.
              </li>
              <li>
                <strong className="font-bold">ارسال رأی نقض‌شده به دادستانی انتظامی.</strong> طبق تبصره ماده ۲۵۷، در صورت نقض رأی هیئت، نسخه‌ای از رأی شورا برای بررسی تخلف احتمالی اعضای هیئت قبلی به دادستان انتظامی مالیاتی ارسال می‌شود.
              </li>
              <li>
                <strong className="font-bold">توقف عملیات اجرایی با اخذ تضمین.</strong> در صورت ارائه تضمین معتبر یا وجه نقد از سوی مودی، اداره امور مالیاتی مکلف است عملیات اجرایی وصول مالیات را تا صدور رأی شورا متوقف کند.
              </li>
            </ul>
          )}

          {activeKey === 'art251m_law' && (
            <div className="space-y-4 rounded-xl bg-[var(--p-surface-low)] border border-[var(--p-border)] p-4 sm:p-5">
              <p className="font-semibold">
                «در مورد مالیات‌های قطعی موضوع این قانون و مالیات‌های غیرمستقیم که در مرجع دیگری قابل طرح نباشد...»
              </p>
              <p>
                بر اساس مفاد این ماده، هرگاه مالیاتی قطعی شده و در هیچ مرجع دیگری قابل رسیدگی نباشد، مودی می‌تواند به ادعای غیرعادلانه بودن مالیات و با ارائه دلایل و مدارک کافی شکایت کند؛ وزیر امور اقتصادی و دارایی اختیار دارد پرونده را به هیئتی سه‌نفره ارجاع دهد که رأی اکثریت آن قطعی و لازم‌الاجراست.
              </p>
            </div>
          )}

          {activeKey === 'art251m_authorized' && (
            <>
              <p>
                با توجه به غیرحضوری بودن رسیدگی در این هیئت و ثبت الکترونیکی شکایت در سامانه وزارت اقتصاد، افراد مجاز برای ثبت و امضای درخواست عبارت‌اند از:
              </p>
              <ul className="space-y-3 rounded-xl bg-[var(--p-surface-low)] border border-[var(--p-border)] p-4 sm:p-5 list-disc list-inside">
                <li>
                  <strong className="font-bold">شخص مودی (حقیقی).</strong> با تایید هویت سیستمی و پیوست مدارک شناسایی.
                </li>
                <li>
                  <strong className="font-bold">صاحبان امضای مجاز (اشخاص حقوقی).</strong> با ثبت شناسه ملی شرکت و پیوست آخرین روزنامه رسمی.
                </li>
                <li>
                  <strong className="font-bold">وکیل رسمی.</strong> با ارائه وکالت‌نامه رسمی محضری که اختیار پیگیری در این مرجع در آن قید شده باشد.
                </li>
                <li>
                  <strong className="font-bold">نمایندگان قانونی در موارد خاص.</strong> وراث (با گواهی انحصار وراثت)، ولی قهری، قیم یا مدیر تصفیه.
                </li>
              </ul>
              <p className="rounded-xl border border-[var(--p-warning)]/40 bg-[var(--p-warning-bg)] p-4 text-[var(--p-warning-text)]">
                <strong className="font-extrabold">نکته:</strong> درخواست در این ماده حق انحصاری مودی است و سازمان امور مالیاتی حق درخواست ندارد.
              </p>
            </>
          )}

          {activeKey === 'art251m_taxpayer' && (
            <ul className="space-y-3 rounded-xl bg-[var(--p-surface-low)] border border-[var(--p-border)] p-4 sm:p-5 list-disc list-inside">
              <li>
                <strong className="font-bold">قطعیت مالیات و عدم امکان طرح در سایر مراجع.</strong> پرونده باید مراحل عادی را طی کرده و قطعی شده باشد و در هیئت‌های حل اختلاف یا شورای عالی قابل طرح نباشد.
              </li>
              <li>
                <strong className="font-bold">نداشتن محدودیت زمانی برای ثبت.</strong> برخلاف مراحل قبلی، طرح شکایت در این ماده مهلت قانونی ندارد.
              </li>
              <li>
                <strong className="font-bold">ثبت سیستمی در سامانه دادما.</strong> مودی باید شکایت، برگ قطعی، آرای قبلی و مستندات خود را در درگاه سامانه دادما وزارت اقتصاد بارگذاری کند.
              </li>
              <li>
                <strong className="font-bold">رفع نقص ظرف ۳۰ روز.</strong> در صورت اعلام نقص مدارک از سوی دبیرخانه، مودی مکلف است ظرف ۳۰ روز از ابلاغ، نواقص را برطرف کند.
              </li>
              <li>
                <strong className="font-bold">عدم طرح هم‌زمان در دیوان عدالت.</strong> در صورت اقامه دعوا در دیوان عدالت اداری، رسیدگی در این هیئت متوقف می‌شود.
              </li>
              <li>
                <strong className="font-bold">توقف نکردن اجرا به صرف شکایت.</strong> ثبت درخواست مانع وصول مالیات نیست، مگر با ارائه تضمین معتبر یا موافقت مرجع ذی‌ربط.
              </li>
            </ul>
          )}

          {activeKey === 'art251m_authority' && (
            <ul className="space-y-3 rounded-xl bg-[var(--p-surface-low)] border border-[var(--p-border)] p-4 sm:p-5 list-disc list-inside">
              <li>
                <strong className="font-bold">بررسی شکلی و ماهوی توسط دادرس و هیئت سه‌نفره.</strong> دبیرخانه پس از دریافت شکایت و اخذ گزارش از اداره مالیات، پرونده را بررسی کرده و پس از موافقت وزیر، برای رسیدگی ماهوی به هیئت سه‌نفره ارجاع می‌دهد.
              </li>
              <li>
                <strong className="font-bold">رعایت مهلت‌های داخلی دبیرخانه و هیئت.</strong> طبق دستورالعمل اجرایی ماده ۲۵۱ مکرر در امین مشاوران، دادرس ظرف ۱۰ روز اظهارنظر اولیه کرده و هیئت سه‌نفره پس از رسیدگی غیرحضوری، ظرف ۱۰ روز رأی را انشا می‌کند.
              </li>
              <li>
                <strong className="font-bold">ارسال سریع و ایمن سوابق پرونده.</strong> اداره امور مالیاتی مکلف است در اسرع وقت تصاویر مصدق و لاک‌ومهرشده پرونده را در اختیار هیئت قرار دهد.
              </li>
              <li>
                <strong className="font-bold">الزام به اجرای رأی قطعی.</strong> رأی اکثریت هیئت قطعی و برای سازمان امور مالیاتی لازم‌الاجراست؛ هرچند مودی همچنان حق اعتراض به این رأی در دیوان عدالت اداری را دارد.
              </li>
            </ul>
          )}
        </article>
      </div>

      <footer className="shrink-0 bg-[var(--p-surface-card)] border-t border-[var(--p-border)] px-4 sm:px-8 py-3 flex items-center justify-end">
        <button
          type="button"
          onClick={onClose}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] hover:bg-[var(--p-surface-container)] text-[var(--p-text)] px-4 h-9 text-xs font-bold transition-colors"
        >
          <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>بازگشت</span>
        </button>
      </footer>
    </div>
  );
};
