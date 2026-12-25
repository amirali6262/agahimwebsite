import {
  HOLIDAY_CALENDAR_CONFIG,
  HolidayCalendarConfig,
  MISSING_HOLIDAYS_WARNING_TEXT,
} from '../config/iranHolidays';

export const JALALI_YEAR_MIN = 1380;
export const JALALI_YEAR_MAX = 1500;

const PERSIAN_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
const ARABIC_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];

export const JALALI_MONTH_NAMES = [
  'فروردین',
  'اردیبهشت',
  'خرداد',
  'تیر',
  'مرداد',
  'شهریور',
  'مهر',
  'آبان',
  'آذر',
  'دی',
  'بهمن',
  'اسفند',
] as const;

export const PERSIAN_WEEKDAYS_SHORT = ['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج'] as const;

export function toEnglishDigits(input: string | number): string {
  let str = String(input);
  for (let i = 0; i < 10; i++) {
    str = str.replaceAll(PERSIAN_DIGITS[i], String(i));
    str = str.replaceAll(ARABIC_DIGITS[i], String(i));
  }
  return str;
}

export function toPersianDigits(input: string | number): string {
  return String(input).replace(/\d/g, (d) => PERSIAN_DIGITS[Number(d)]);
}

export function formatRials(amount: number): string {
  const formatted = new Intl.NumberFormat('fa-IR').format(Math.round(amount || 0));
  return `${formatted} ریال`;
}

const PERSIAN_WORD_ONES = [
  '',
  'یک',
  'دو',
  'سه',
  'چهار',
  'پنج',
  'شش',
  'هفت',
  'هشت',
  'نه',
];
const PERSIAN_WORD_TEENS = [
  'ده',
  'یازده',
  'دوازده',
  'سیزده',
  'چهارده',
  'پانزده',
  'شانزده',
  'هفده',
  'هجده',
  'نوزده',
];
const PERSIAN_WORD_TENS = [
  '',
  '',
  'بیست',
  'سی',
  'چهل',
  'پنجاه',
  'شصت',
  'هفتاد',
  'هشتاد',
  'نود',
];
const PERSIAN_WORD_HUNDREDS = [
  '',
  'یکصد',
  'دویست',
  'سیصد',
  'چهارصد',
  'پانصد',
  'ششصد',
  'هفتصد',
  'هشتصد',
  'نهصد',
];
const PERSIAN_WORD_SCALES = ['', ' هزار', ' میلیون', ' میلیارد', ' همت'];

function threeDigitToPersianWords(value: number): string {
  const parts: string[] = [];
  const hundreds = Math.floor(value / 100);
  const remainder = value % 100;
  if (hundreds > 0) parts.push(PERSIAN_WORD_HUNDREDS[hundreds]);
  if (remainder >= 10 && remainder < 20) {
    parts.push(PERSIAN_WORD_TEENS[remainder - 10]);
  } else {
    const tens = Math.floor(remainder / 10);
    const ones = remainder % 10;
    if (tens > 0) parts.push(PERSIAN_WORD_TENS[tens]);
    if (ones > 0) parts.push(PERSIAN_WORD_ONES[ones]);
  }
  return parts.join(' و ');
}

export function numberToPersianWords(input: number): string {
  let value = Math.floor(Math.abs(Number.isFinite(input) ? input : 0));
  if (value === 0) return 'صفر';
  const chunks: string[] = [];
  let scale = 0;
  while (value > 0) {
    const chunk = value % 1000;
    if (chunk > 0) {
      chunks.unshift(
        `${threeDigitToPersianWords(chunk)}${PERSIAN_WORD_SCALES[scale] ?? ''}`,
      );
    }
    value = Math.floor(value / 1000);
    scale += 1;
  }
  return chunks.join(' و ');
}

export function formatRialsInWords(amount: number): string {
  return `${numberToPersianWords(amount)} ریال`;
}

export function extractRawDigits(input: string | number): string {
  return toEnglishDigits(input).replace(/[^\d]/g, '');
}

export function formatGroupedDigits(
  input: string | number | undefined | null,
  persianDigits = true,
): string {
  if (input === undefined || input === null || input === '') return '';
  const digits = extractRawDigits(input);
  if (!digits) return '';
  const normalized = digits.replace(/^0+(?=\d)/, '');
  const grouped = normalized.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return persianDigits ? toPersianDigits(grouped) : grouped;
}

export function parseGroupedNumber(
  input: string | number | undefined | null,
): number | undefined {
  if (input === undefined || input === null) return undefined;
  const digits = extractRawDigits(input);
  if (!digits) return undefined;
  const num = Number(digits);
  return Number.isFinite(num) ? num : undefined;
}

export function div(a: number, b: number): number {
  return Math.trunc(a / b);
}

export function mod(a: number, b: number): number {
  return a - div(a, b) * b;
}

/**
 * Standard Jalaali algorithm (valid well past 1500 SH)
 */
function jalCal(jy: number): {leap: number; gy: number; march: number} {
  const breaks = [
    -61, 9, 38, 199, 426, 686, 756, 818, 1111, 1181, 1210, 1635, 2060, 2097,
    2192, 2262, 2324, 2394, 2456, 3178,
  ];
  const gy = jy + 621;
  let leapJ = -14;
  let jp = breaks[0];
  let jump = 0;

  for (let i = 1; i < breaks.length; i++) {
    const jm = breaks[i];
    jump = jm - jp;
    if (jy < jm) break;
    leapJ = leapJ + div(jump, 33) * 8 + div(mod(jump, 33), 4);
    jp = jm;
  }

  let n = jy - jp;
  leapJ = leapJ + div(n, 33) * 8 + div(mod(n, 33) + 3, 4);
  if (mod(jump, 33) === 4 && jump - n === 4) {
    leapJ += 1;
  }

  const leapG = div(gy, 4) - div((div(gy, 100) + 1) * 3, 4) - 150;
  const march = 20 + leapJ - leapG;

  if (jump - n < 6) {
    n = n - jump + div(jump + 4, 33) * 33;
  }
  let leap = mod(mod(n + 1, 33) - 1, 4);
  if (leap === -1) leap = 4;

  return {leap, gy, march};
}

export function isJalaliLeapYear(jy: number): boolean {
  return jalCal(jy).leap === 0;
}

export function getJalaliMonthDays(jy: number, jm: number): number {
  if (jm <= 6) return 31;
  if (jm <= 11) return 30;
  return isJalaliLeapYear(jy) ? 30 : 29;
}

function j2d(jy: number, jm: number, jd: number): number {
  const r = jalCal(jy);
  return (
    g2d(r.gy, 3, r.march) + (jm - 1) * 31 - div(jm, 7) * (jm - 7) + jd - 1
  );
}

function d2j(jdn: number): {jy: number; jm: number; jd: number} {
  const gy = d2g(jdn).gy;
  let jy = gy - 621;
  const r = jalCal(jy);
  const jdn1f = g2d(gy, 3, r.march);
  let k = jdn - jdn1f;
  if (k >= 0) {
    if (k <= 185) {
      const jm = 1 + div(k, 31);
      const jd = mod(k, 31) + 1;
      return {jy, jm, jd};
    } else {
      k -= 186;
    }
  } else {
    jy -= 1;
    k += 179;
    if (r.leap === 1) k += 1;
  }
  const jm = 7 + div(k, 30);
  const jd = mod(k, 30) + 1;
  return {jy, jm, jd};
}

function g2d(gy: number, gm: number, gd: number): number {
  let d =
    div((gy + div(gm - 8, 6) + 100100) * 1461, 4) +
    div(153 * mod(gm + 9, 12) + 2, 5) +
    gd -
    34840408;
  d = d - div(div(gy + 100100 + div(gm - 8, 6), 100) * 3, 4) + 752;
  return d;
}

function d2g(jdn: number): {gy: number; gm: number; gd: number} {
  let j = 4 * jdn + 139361631;
  j = j + div(div(4 * jdn + 183187720, 146097) * 3, 4) * 4 - 3908;
  const i = div(mod(j, 1461), 4) * 5 + 308;
  const gd = div(mod(i, 153), 5) + 1;
  const gm = mod(div(i, 153), 12) + 1;
  const gy = div(j, 1461) - 100100 + div(8 - gm, 6);
  return {gy, gm, gd};
}

export function gregorianToJalali(
  gy: number,
  gm: number,
  gd: number,
): {jy: number; jm: number; jd: number} {
  return d2j(g2d(gy, gm, gd));
}

export function jalaliToGregorian(
  jy: number,
  jm: number,
  jd: number,
): {gy: number; gm: number; gd: number} {
  return d2g(j2d(jy, jm, jd));
}

export function formatJalaliDate(jy: number, jm: number, jd: number): string {
  const y = String(jy).padStart(4, '0');
  const m = String(jm).padStart(2, '0');
  const d = String(jd).padStart(2, '0');
  return `${y}/${m}/${d}`;
}

export function getTodayJalali(): {jy: number; jm: number; jd: number} {
  const now = new Date();
  return gregorianToJalali(
    now.getFullYear(),
    now.getMonth() + 1,
    now.getDate(),
  );
}

export function getTodayJalaliString(): string {
  const {jy, jm, jd} = getTodayJalali();
  return formatJalaliDate(jy, jm, jd);
}

export function parseJalaliString(
  dateStr: string,
): {jy: number; jm: number; jd: number} | null {
  const normalized = toEnglishDigits(dateStr).trim();
  const match = /^(\d{4})[/-](\d{1,2})[/-](\d{1,2})$/.exec(normalized);
  if (!match) return null;
  const jy = Number(match[1]);
  const jm = Number(match[2]);
  const jd = Number(match[3]);
  if (jy < JALALI_YEAR_MIN || jy > JALALI_YEAR_MAX) return null;
  if (jm < 1 || jm > 12) return null;
  const maxDays = getJalaliMonthDays(jy, jm);
  if (jd < 1 || jd > maxDays) return null;
  return {jy, jm, jd};
}

export function daysUntilJalaliDate(dateStr: string): number | null {
  const parsed = parseJalaliString(dateStr);
  if (!parsed) return null;
  const today = getTodayJalali();
  const targetJdn = j2d(parsed.jy, parsed.jm, parsed.jd);
  const todayJdn = j2d(today.jy, today.jm, today.jd);
  return targetJdn - todayJdn;
}

export function diffJalaliDays(
  fromDateStr: string,
  toDateStr: string,
): number | null {
  const from = parseJalaliString(fromDateStr);
  const to = parseJalaliString(toDateStr);
  if (!from || !to) return null;
  return j2d(to.jy, to.jm, to.jd) - j2d(from.jy, from.jm, from.jd);
}

/**
 * Returns day-of-week in Persian week (0 = Saturday / شنبه, 6 = Friday / جمعه)
 */
export function getJalaliWeekdayIndex(jy: number, jm: number, jd: number): number {
  const g = jalaliToGregorian(jy, jm, jd);
  const date = new Date(g.gy, g.gm - 1, g.gd);
  const jsDay = date.getDay(); // 0 = Sun, 6 = Sat
  return (jsDay + 1) % 7;
}

export function addDaysToJalali(
  jy: number,
  jm: number,
  jd: number,
  days: number,
): string {
  const jdn = j2d(jy, jm, jd) + days;
  const res = d2j(jdn);
  return formatJalaliDate(res.jy, res.jm, res.jd);
}

export interface DeadlineAdjustmentResult {
  /** Final due date in 'YYYY/MM/DD' shifted forward to the first working day when needed. */
  date: string;
  /** Raw unshifted date before weekend/holiday rollover. */
  rawDate: string;
  /** True when the due date was shifted forward due to Friday/Thursday/official holiday. */
  shifted: boolean;
  /** Years checked during calculation/rollover whose official holiday list is missing. */
  missingHolidayYears: number[];
  /** Persian warning message when any checked year lacks an official holiday list. */
  holidayWarning?: string;
}

/**
 * Adds `days` to a Jalali date and moves the final due date forward to the
 * first working day if it lands on a Friday (or Thursday if configured) or on
 * an official holiday from the year-by-year holiday table.
 */
export function calculateDeadlineDate(
  startDateStr: string,
  days: number,
  config: HolidayCalendarConfig = HOLIDAY_CALENDAR_CONFIG,
): DeadlineAdjustmentResult | null {
  const parsed = parseJalaliString(startDateStr);
  if (!parsed) return null;
  const rawDate = addDaysToJalali(parsed.jy, parsed.jm, parsed.jd, days);
  const rawParsed = parseJalaliString(rawDate);
  if (!rawParsed) return null;

  let currentJdn = j2d(rawParsed.jy, rawParsed.jm, rawParsed.jd);
  const missingYears = new Set<number>();
  const holidayCache = new Map<number, Set<string> | null>();

  const getYearHolidays = (jy: number): Set<string> | null => {
    if (holidayCache.has(jy)) return holidayCache.get(jy)!;
    const list = config.holidaysByYear[jy];
    if (!list) {
      missingYears.add(jy);
      holidayCache.set(jy, null);
      return null;
    }
    const normalized = new Set(list.map((d) => toEnglishDigits(d).trim()));
    holidayCache.set(jy, normalized);
    return normalized;
  };

  let shifted = false;
  for (let i = 0; i < 366; i++) {
    const cur = d2j(currentJdn);
    const curStr = formatJalaliDate(cur.jy, cur.jm, cur.jd);
    const weekday = getJalaliWeekdayIndex(cur.jy, cur.jm, cur.jd); // 0=Sat, 5=Thu, 6=Fri
    const yearHolidays = getYearHolidays(cur.jy);
    const isFriday = config.treatFridayAsHoliday && weekday === 6;
    const isThursday = config.treatThursdayAsHoliday && weekday === 5;
    const isOfficialHoliday = Boolean(yearHolidays?.has(curStr));

    if (!isFriday && !isThursday && !isOfficialHoliday) {
      break;
    }
    shifted = true;
    currentJdn += 1;
  }

  const finalParts = d2j(currentJdn);
  const date = formatJalaliDate(finalParts.jy, finalParts.jm, finalParts.jd);
  const missingHolidayYears = Array.from(missingYears).sort((a, b) => a - b);

  return {
    date,
    rawDate,
    shifted,
    missingHolidayYears,
    holidayWarning:
      missingHolidayYears.length > 0
        ? MISSING_HOLIDAYS_WARNING_TEXT
        : undefined,
  };
}

/** Convenience wrapper returning only the adjusted deadline date string. */
export function addDeadlineDays(
  startDateStr: string,
  days: number,
  config: HolidayCalendarConfig = HOLIDAY_CALENDAR_CONFIG,
): string | null {
  return calculateDeadlineDate(startDateStr, days, config)?.date ?? null;
}

/** Returns a warning if the official holiday list is missing for the year of `dateStr`. */
export function getMissingHolidayWarning(
  dateStr: string | null | undefined,
  config: HolidayCalendarConfig = HOLIDAY_CALENDAR_CONFIG,
): string | undefined {
  if (!dateStr) return undefined;
  const parsed = parseJalaliString(dateStr);
  if (!parsed) return undefined;
  return config.holidaysByYear[parsed.jy]
    ? undefined
    : MISSING_HOLIDAYS_WARNING_TEXT;
}

/**
 * Adds (or subtracts) calendar months in the Jalali calendar.
 * If the resulting target month has fewer days than `jd` (e.g., Shahrivar 31 + 6 months -> Esfand 29/30),
 * the day is clamped to the last valid day of the target month.
 */
export function addMonthsToJalali(
  jy: number,
  jm: number,
  jd: number,
  months: number,
): string {
  const totalMonths = jy * 12 + (jm - 1) + months;
  const targetYear = Math.floor(totalMonths / 12);
  const targetMonth = (((totalMonths % 12) + 12) % 12) + 1;
  const maxDay = getJalaliMonthDays(targetYear, targetMonth);
  const targetDay = Math.min(jd, maxDay);
  return formatJalaliDate(targetYear, targetMonth, targetDay);
}

export function addMonthsToJalaliString(
  dateStr: string,
  months: number,
): string | null {
  const parsed = parseJalaliString(dateStr);
  if (!parsed) return null;
  return addMonthsToJalali(parsed.jy, parsed.jm, parsed.jd, months);
}

/**
 * Splits the delay between two Jalali dates into whole calendar months and
 * remaining days. `fullMonths` counts complete calendar months; `remainderDays`
 * counts the leftover days after those months; `totalDays` is the exact day span.
 */
export function getJalaliDelayParts(
  startDate: string,
  endDate: string,
): {fullMonths: number; remainderDays: number; totalDays: number} | null {
  const s = parseJalaliString(startDate);
  const e = parseJalaliString(endDate);
  if (!s || !e) return null;
  const totalDays = j2d(e.jy, e.jm, e.jd) - j2d(s.jy, s.jm, s.jd);
  if (totalDays <= 0) {
    return {fullMonths: 0, remainderDays: 0, totalDays: Math.max(0, totalDays)};
  }
  const monthDiff = (e.jy - s.jy) * 12 + (e.jm - s.jm);
  if (monthDiff > 0) {
    const shiftedForward = parseJalaliString(
      addMonthsToJalali(s.jy, s.jm, s.jd, monthDiff),
    );
    if (shiftedForward) {
      const rem =
        j2d(e.jy, e.jm, e.jd) -
        j2d(shiftedForward.jy, shiftedForward.jm, shiftedForward.jd);
      if (rem >= 0) {
        return {fullMonths: monthDiff, remainderDays: rem, totalDays};
      }
    }
  }
  const fullMonths = Math.max(0, monthDiff - 1);
  const shifted = parseJalaliString(
    addMonthsToJalali(s.jy, s.jm, s.jd, fullMonths),
  );
  const remainderDays = shifted
    ? Math.max(
        0,
        j2d(e.jy, e.jm, e.jd) - j2d(shifted.jy, shifted.jm, shifted.jd),
      )
    : totalDays;
  return {fullMonths, remainderDays, totalDays};
}

export function compareJalaliDates(a: string, b: string): number | null {
  const pa = parseJalaliString(a);
  const pb = parseJalaliString(b);
  if (!pa || !pb) return null;
  return j2d(pa.jy, pa.jm, pa.jd) - j2d(pb.jy, pb.jm, pb.jd);
}
