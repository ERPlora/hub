import { describe, expect, it } from 'vitest';

import {
  changeExpensePeriodKind,
  currentExpensePeriod,
  expensePeriod,
  expenseRange,
  moveExpensePeriod,
  readExpensePeriod,
} from './expensePeriod';

/** The business's day the screens pass in. */
const TODAY = '2026-12-24';

describe('expensePeriod', () => {
  it('defaults to the current month and moves across year boundaries', () => {
    const current = currentExpensePeriod('2026-12-06');
    expect(current).toMatchObject({ kind: 'month', period: '2026-12', date_from: '2026-12-01', date_to: '2026-12-31' });
    expect(moveExpensePeriod(current, -1)).toMatchObject({ period: '2026-11' });
    expect(moveExpensePeriod(current, 1)).toMatchObject({ period: '2027-01', date_from: '2027-01-01' });
  });

  it.each([
    ['month', 2024, 2, '2024-02', '2024-02-01', '2024-02-29'],
    ['quarter', 2026, 1, '2026-Q1', '2026-01-01', '2026-03-31'],
    ['half', 2026, 1, '2026-H1', '2026-01-01', '2026-06-30'],
    ['year', 2025, 1, '2025', '2025-01-01', '2025-12-31'],
  ] as const)('maps %s to its issue-date range', (kind, year, index, period, from, to) => {
    expect(expensePeriod(kind, year, index)).toEqual({ kind, year, index, period, date_from: from, date_to: to });
  });

  it('keeps the containing part when changing period type and moves by that type', () => {
    const december = expensePeriod('month', 2026, 12);
    const quarter = changeExpensePeriodKind(december, 'quarter', TODAY);
    expect(quarter.period).toBe('2026-Q4');
    expect(moveExpensePeriod(quarter, -2).period).toBe('2026-Q2');
    expect(moveExpensePeriod(quarter, 1).period).toBe('2027-Q1');
    const half = changeExpensePeriodKind(december, 'half', TODAY);
    expect(half.period).toBe('2026-H2');
    expect(moveExpensePeriod(half, -2).period).toBe('2025-H2');
    expect(changeExpensePeriodKind(december, 'year', TODAY).period).toBe('2026');
  });

  it('opens the new kind on the period in course when the one on view holds today', () => {
    const today = '2026-12-24';
    expect(changeExpensePeriodKind(expensePeriod('quarter', 2026, 4), 'month', today).period).toBe('2026-12');
    expect(changeExpensePeriodKind(expensePeriod('half', 2026, 2), 'quarter', today).period).toBe('2026-Q4');
    expect(changeExpensePeriodKind(expensePeriod('year', 2026), 'month', today).period).toBe('2026-12');
    expect(changeExpensePeriodKind(expenseRange('2026-07-01', '2027-06-30'), 'month', '2027-02-10').period).toBe('2027-02');
  });

  it('opens the new kind where a period that does not hold today starts', () => {
    const today = '2026-12-24';
    expect(changeExpensePeriodKind(expensePeriod('quarter', 2026, 2), 'month', today).period).toBe('2026-04');
    expect(changeExpensePeriodKind(expensePeriod('year', 2025), 'month', today).period).toBe('2025-01');
    expect(changeExpensePeriodKind(expensePeriod('month', 2027, 1), 'quarter', today).period).toBe('2027-Q1');
  });

  it('restores a selection from the URL period or its existing dates', () => {
    expect(readExpensePeriod(TODAY, { period: '2025-Q3' })).toMatchObject({ kind: 'quarter', year: 2025, index: 3 });
    expect(readExpensePeriod(TODAY, { dateFrom: '2026-07-01', dateTo: '2026-09-30' })).toMatchObject({ period: '2026-Q3' });
    expect(readExpensePeriod(TODAY, { dateFrom: '2026-01-01', dateTo: '2026-12-31' })).toMatchObject({ period: '2026' });
  });

  it('reads a range of dates from the URL, as its period or as dates no calendar period matches', () => {
    expect(readExpensePeriod(TODAY, { period: '2025-07-01/2026-06-30' })).toEqual({
      kind: 'range', year: 2025, index: 1, period: '2025-07-01/2026-06-30', date_from: '2025-07-01', date_to: '2026-06-30',
    });
    expect(readExpensePeriod(TODAY, { dateFrom: '2026-03-10', dateTo: '2026-04-20' })).toMatchObject({ kind: 'range', period: '2026-03-10/2026-04-20' });
    expect(readExpensePeriod(TODAY, { period: '2026-06-30/2026-01-01' })).toEqual(currentExpensePeriod(TODAY));
    expect(readExpensePeriod(TODAY, { dateFrom: '2026-06-30', dateTo: '2026-01-01' })).toEqual(currentExpensePeriod(TODAY));
  });

  it('turns a period into its dates and dates back into the period where they start', () => {
    const range = changeExpensePeriodKind(expensePeriod('quarter', 2026, 3), 'range', TODAY);
    expect(range).toEqual(expenseRange('2026-07-01', '2026-09-30'));
    expect(range.period).toBe('2026-07-01/2026-09-30');
    const dates = expenseRange('2025-08-15', '2026-02-10');
    expect(changeExpensePeriodKind(dates, 'month', TODAY).period).toBe('2025-08');
    expect(changeExpensePeriodKind(dates, 'quarter', TODAY).period).toBe('2025-Q3');
    expect(changeExpensePeriodKind(dates, 'half', TODAY).period).toBe('2025-H2');
    expect(changeExpensePeriodKind(dates, 'year', TODAY).period).toBe('2025');
  });

  it('never moves a range of dates: it has no period before or after', () => {
    const dates = expenseRange('2025-08-15', '2026-02-10');
    expect(moveExpensePeriod(dates, 1)).toEqual(dates);
    expect(moveExpensePeriod(dates, -1)).toEqual(dates);
  });
});
