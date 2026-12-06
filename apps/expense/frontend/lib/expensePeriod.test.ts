import { describe, expect, it } from 'vitest';

import {
  changeExpensePeriodKind,
  currentExpensePeriod,
  expensePeriod,
  moveExpensePeriod,
  readExpensePeriod,
} from './expensePeriod';

describe('expensePeriod', () => {
  it('defaults to the current month and moves across year boundaries', () => {
    const current = currentExpensePeriod(new Date(2026, 11, 6));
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
    const quarter = changeExpensePeriodKind(december, 'quarter');
    expect(quarter.period).toBe('2026-Q4');
    expect(moveExpensePeriod(quarter, -2).period).toBe('2026-Q2');
    expect(moveExpensePeriod(quarter, 1).period).toBe('2027-Q1');
    const half = changeExpensePeriodKind(december, 'half');
    expect(half.period).toBe('2026-H2');
    expect(moveExpensePeriod(half, -2).period).toBe('2025-H2');
    expect(changeExpensePeriodKind(december, 'year').period).toBe('2026');
  });

  it('restores a selection from the URL period or its existing dates', () => {
    expect(readExpensePeriod('2025-Q3')).toMatchObject({ kind: 'quarter', year: 2025, index: 3 });
    expect(readExpensePeriod(undefined, '2026-07-01', '2026-09-30')).toMatchObject({ period: '2026-Q3' });
    expect(readExpensePeriod(undefined, '2026-01-01', '2026-12-31')).toMatchObject({ period: '2026' });
  });
});
