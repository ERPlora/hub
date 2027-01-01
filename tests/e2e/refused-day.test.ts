// The date a manual invoice is refused for, whatever day the e2e runs: the dates of a series go in the order of its
// numbers, and each year has its own series.
import { describe, expect, it } from 'vitest';

import { refusedDay } from './refused-day';

const DAY_MS = 86_400_000;
const daysOf = (year: number): string[] =>
  Array.from({ length: 366 }, (_, n) => new Date(Date.UTC(year, 0, 1) + n * DAY_MS).toISOString().slice(0, 10)).filter((day) => day.startsWith(`${year}`));

describe('refusedDay', () => {
  it('is two days before today, when that is a day of this year', () => {
    expect(refusedDay('2027-01-03')).toEqual({ refused: '2027-01-01', last: '2027-01-03' });
    expect(refusedDay('2027-03-01')).toEqual({ refused: '2027-02-27', last: '2027-03-01' });
  });

  it('on the first two days of a year is the day before the last one of the year that ended', () => {
    for (const today of ['2027-01-01', '2027-01-02']) expect(refusedDay(today)).toEqual({ refused: '2026-12-30', last: '2026-12-31' });
  });

  it('on any day goes before an invoice of its own year, none of them later than today', () => {
    for (const today of [...daysOf(2027), ...daysOf(2028)]) {
      const { refused, last } = refusedDay(today);
      expect([refused < last, last <= today, refused.slice(0, 4) === last.slice(0, 4)], today).toEqual([true, true, true]);
    }
  });
});
