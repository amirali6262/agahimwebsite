## گزارش umfassترین تغییرات اعمال شده

### خلاصه تغییرات در چهار فایل مجاز:

---

#### ۱. `src/types/tax.ts` - اضافه کردن انواع رویداد جدید و فیلدهایadded:
- **CaseEventType**: اضافه شدن انواع رویداد جدید:
  - `executive_order_issued` (برد اجرایی ماده ۲۱۰)
  - `installment_agreement` (قرارداد تقسیط رسمی ماده ۱۶۷)
  - `lift_seizure` (رفع اثر/توقیف اجرایی)
  - `penalty_forgiveness_191` (بخشودگی جرائم ماده ۱۹۱)
  - `objection_216_executive` (اعتراض به عملیات اجرایی ماده ۲۱۶)
  - `executive_verdict_216` (رأی هیأت در اعتراض-operations-executive ۲۱۶)
- **TaxCaseEvent**: اضافه شدن فیلدهای مرتبط:
  - `executionOrderNumber`, `executionOrderDate`, `executionAmountRials` - برای decreto اجرایی
  - `installmentAmountRials`, `installmentCount`, `installmentStartDate` - برای قرارداد تقسيط
  - `forgivenPenaltyRials` - مبلغ جریمه بخشوده‌شده (ماده ۱۹۱)
  - `executiveObjectionOutcome` ('confirm' | 'cancel_adjust') - نتیجه اعتراض-operations-executive
  - `executiveObjectionDate` - تاریخ ثبت objections-operations-executive

#### ۲. `src/config/stageFlowConfig.ts` - پیکربد جدید:
- اضافه شدن `periodicReminderDays: 30` به `StageDeadlineConfig` - یادآر پیگیری دوره‌ای
- اضافه شدن ۶ورود جدید به `EVENT_ACTION_CATALOG`:
  - `executive_order_issued`
  - `installment_agreement`
  - `lift_seizure`
  - `penalty_forgiveness_191`
  - `objection_216_executive`
  - `executive_verdict_216`

#### ۳. `src/utils/caseLifecycle.ts` - منطق عملکرد:
- **یادآر پیگیری دوره‌ای**: برای وضعیت‌های `awaiting_final_sheet` و همهٔ `*_waiting_invite`، افزودن یادآر پیگیری با پیش‌فرض ۳۰ روز از تاریخ ابلاغ/رویداد
- **تشخیص خارج از مهلت**: افزودن بررسی اختصاصی برای `objection_238` - هشدار "مهلته اعتراض ماده ۲۳۸" هنگام ثبت خارج از ۳۰ روز از ابلاغ
- Logics current `nextDeadline` computation unchanged (extends mev functionality)

#### ۴. `src/components/portal/EventsCaseWorkflowModal.tsx` - نمایش وál:
- به‌روزسازی بخش `buildStageSpec` برای نمایش گزینه‌های جدید در مراحل مختلف:
  - مرحله `final_sheet_issued`: گزینه‌های recién افزوده (اقدام اجرایی، بخشودگی، اعتراض-operations-executive)
  - Etapa `board_primary_verdict_issued` با `isPostAmendedAssessment`: گزینه‌های "اعتراض به هیأت تجدیدنظر" و "مختومه کردن"
  - otros stadi con atualizaciones menores en la UI

---

### نتایج تست و بیلد:

- **npx tsc --noEmit**: ۰ خطا (success)
- **npm run build**: sucesso (0 errors, 2129 modules transformed)
- **npm test -- --run**: ۱۷ تست، همه_passed

### تغییراتdiliniş:
تمام تغییرات صرفاً در موتور گردش کار و مرحله‌های تعیین تکلیف انجام شده است. هیچ تغییری در.pages، منوها، داشبورد، تقویم، گزارش‌ها، احراز هویت یا استایل کلی pertal انجام نشده است.

### حالت اجرایی:
تمام امکانات افزوده شده در دسترس هستند و سیستم از 등록 خارج از مهلت فقط هشدار می‌دهد (بدون block کردن ثبت), مطابق با قوانين مالیاتی ایران (ق.م.م).