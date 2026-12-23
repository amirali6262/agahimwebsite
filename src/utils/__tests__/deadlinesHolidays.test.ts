import {describe, expect, it} from 'vitest';
import {
  addDaysToJalali,
  calculateDeadlineDate,
  getJalaliWeekdayIndex,
  getMissingHolidayWarning,
  parseJalaliString,
} from '../jalali';
import {HolidayCalendarConfig} from '../../config/iranHolidays';

function makeConfig(
  holidaysByYear: Record<number, readonly string[]>,
  treatThursdayAsHoliday = false,
): HolidayCalendarConfig {
  return {
    treatFridayAsHoliday: true,
    treatThursdayAsHoliday,
    holidaysByYear,
  };
}

describe('calculateDeadlineDate (holidays and Friday rollover)', () => {
  it('shifts a deadline falling on Friday to Saturday', () => {
    // 1404/01/08 is Friday (weekday index 6) — verify first
    const friday = '1404/01/08';
    const p = parseJalaliString(friday)!;
    expect(getJalaliWeekdayIndex(p.jy, p.jm, p.jd)).toBe(6);

    const start = addDaysToJalali(p.jy, p.jm, p.jd, -30);
    const res = calculateDeadlineDate(start, 30, makeConfig({1404: [], 1403: []}));
    expect(res?.rawDate).toBe(friday);
    expect(res?.date).toBe('1404/01/09');
    expect(res?.shifted).toBe(true);
    expect(res?.missingHolidayYears).toEqual([]);
    expect(res?.holidayWarning).toBeUndefined();
  });

  it('keeps a normal working day unchanged when holiday list exists', () => {
    // 1404/01/09 is Saturday (working day)
    const start = addDaysToJalali(1404, 1, 9, -20);
    const res = calculateDeadlineDate(start, 20, makeConfig({1404: [], 1403: []}));
    expect(res?.rawDate).toBe('1404/01/09');
    expect(res?.date).toBe('1404/01/09');
    expect(res?.shifted).toBe(false);
    expect(res?.holidayWarning).toBeUndefined();
  });

  it('skips consecutive official holidays plus Friday to the first working day', () => {
    // 1404/01/06 (Wed), 1404/01/07 (Thu) official holidays + 1404/01/08 (Fri) -> 1404/01/09 (Sat)
    const p = parseJalaliString('1404/01/06')!;
    expect(getJalaliWeekdayIndex(p.jy, p.jm, p.jd)).toBe(4);
    const start = addDaysToJalali(p.jy, p.jm, p.jd, -10);
    const cfg = makeConfig({
      1403: [],
      1404: ['1404/01/06', '1404/01/07'],
    });
    const res = calculateDeadlineDate(start, 10, cfg);
    expect(res?.rawDate).toBe('1404/01/06');
    expect(res?.date).toBe('1404/01/09');
    expect(res?.shifted).toBe(true);
  });

  it('rolls over across year end (Esfand to Farvardin) and checks both years', () => {
    // 1404 is non-leap (Esfand has 29 days). 1404/12/29 is Thursday.
    // Make 1404/12/29, 1405/01/01 (Sat), 1405/01/02 (Sun) holidays -> 1405/01/03 (Mon)
    const start = addDaysToJalali(1404, 12, 29, -30);
    const cfg = makeConfig({
      1404: ['1404/12/29'],
      1405: ['1405/01/01', '1405/01/02'],
    });
    const res = calculateDeadlineDate(start, 30, cfg);
    expect(res?.rawDate).toBe('1404/12/29');
    expect(res?.date).toBe('1405/01/03');
    expect(res?.shifted).toBe(true);
    expect(res?.missingHolidayYears).toEqual([]);
  });

  it('warns when the holiday list for a target year is missing', () => {
    const start = addDaysToJalali(1404, 12, 29, -15);
    // 1404 has holiday list, 1405 is missing; rolling past 1404/12/29 + Fri 1405/01/01 checks 1405
    const cfg = makeConfig({
      1404: ['1404/12/29'],
    });
    const res = calculateDeadlineDate(start, 15, cfg);
    expect(res?.missingHolidayYears).toContain(1405);
    expect(res?.holidayWarning).toBeTruthy();
    expect(getMissingHolidayWarning('1405/01/10', cfg)).toBeTruthy();
    expect(getMissingHolidayWarning('1404/05/10', cfg)).toBeUndefined();
  });

  it('respects treatThursdayAsHoliday option when enabled', () => {
    // 1404/01/07 is Thursday
    const p = parseJalaliString('1404/01/07')!;
    expect(getJalaliWeekdayIndex(p.jy, p.jm, p.jd)).toBe(5);
    const start = addDaysToJalali(p.jy, p.jm, p.jd, -5);
    const withoutThu = calculateDeadlineDate(start, 5, makeConfig({1404: []}, false));
    expect(withoutThu?.date).toBe('1404/01/07');

    const withThu = calculateDeadlineDate(start, 5, makeConfig({1404: []}, true));
    expect(withThu?.date).toBe('1404/01/09');
    expect(withThu?.shifted).toBe(true);
  });
});
