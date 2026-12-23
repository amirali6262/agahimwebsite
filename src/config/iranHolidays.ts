/**
 * فهرست تعطیلات رسمی ایران به‌تفکیک سال شمسی.
 * فرمت هر تاریخ: 'YYYY/MM/DD' با ارقام انگلیسی (مثال: '1404/01/01').
 *
 * تاریخ‌ها به‌عمد خالی گذاشته شده‌اند تا فقط فهرست رسمی تأییدشده وارد شود
 * و هیچ تاریخی حدس زده یا ساخته نشود.
 * اگر کلید سال در این شیء وجود نداشته باشد، سامانه کنار تاریخ سررسید هشدار
 * می‌دهد که تعطیلات رسمی آن سال لحاظ نشده‌اند.
 */
export const OFFICIAL_HOLIDAYS_BY_YEAR: Readonly<
  Partial<Record<number, readonly string[]>>
> = {
  // مثال برای افزودن فهرست رسمی:
  // 1404: [
  //   '1404/01/01',
  //   '1404/01/02',
  // ],
};

export interface HolidayCalendarConfig {
  /** Whether Fridays are treated as non-working days (true by default). */
  treatFridayAsHoliday: boolean;
  /** Whether Thursdays are treated as non-working days (configurable per user decision). */
  treatThursdayAsHoliday: boolean;
  /** Year-by-year official holiday dates in 'YYYY/MM/DD' format (English digits). */
  holidaysByYear: Readonly<Partial<Record<number, readonly string[]>>>;
}

export const HOLIDAY_CALENDAR_CONFIG: HolidayCalendarConfig = {
  treatFridayAsHoliday: true,
  treatThursdayAsHoliday: false,
  holidaysByYear: OFFICIAL_HOLIDAYS_BY_YEAR,
};

export const MISSING_HOLIDAYS_WARNING_TEXT =
  'تعطیلات رسمی این سال ثبت نشده و لحاظ نشده‌اند (فقط جمعه‌ها جابه‌جا می‌شوند).';
