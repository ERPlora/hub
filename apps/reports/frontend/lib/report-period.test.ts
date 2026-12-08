// What «Analyze» of a list opens a report with: the list's days, those of its filter of days, as the report's period;
// the rest of its filters stay the data's own.
import type { DataTableColumn } from '@erplora/ui/components';
import { describe, expect, it } from 'vitest';

import { dateKeys, reportPeriod } from './report-period';

const DATES = ['date_from', 'date_to'] as const;

describe('reportPeriod', () => {
  it('makes a range of the list with both days the report’s period, leaving the days out of its filters', () => {
    const params = { date_from: '2026-12-01', date_to: '2026-12-05', status: 'completed' };
    expect(reportPeriod(params, DATES)).toEqual({
      params: { status: 'completed' },
      period: { period: 'custom', period_from: '2026-12-01', period_to: '2026-12-05' },
    });
  });

  it('is the whole time for a dated list without days, and a range open at one end stays a filter', () => {
    expect(reportPeriod({ status: 'open' }, ['opened_from', 'opened_to'])).toEqual({ params: { status: 'open' }, period: { period: '' } });
    expect(reportPeriod({ date_to: '2026-12-05' }, DATES)).toEqual({ params: { date_to: '2026-12-05' }, period: { period: '' } });
  });

  it('sends no period for a list without dates: the report keeps its own', () => {
    expect(reportPeriod({ search: 'café' })).toEqual({ params: { search: 'café' }, period: {} });
  });
});

describe('dateKeys', () => {
  it('names the two filters of the list’s first range of days, by their own names or by its column’s', () => {
    const columns = [
      { key: 'total', label: 'Total', filter: { type: 'range', keys: ['total_min', 'total_max'] } },
      { key: 'created_at', label: 'Date', filter: { type: 'daterange', keys: ['date_from', 'date_to'] } },
      { key: 'paid_on', label: 'Paid', filter: { type: 'daterange' } },
    ] as DataTableColumn<never>[];
    expect(dateKeys(columns)).toEqual(['date_from', 'date_to']);
    expect(dateKeys(columns.slice(2))).toEqual(['paid_on_from', 'paid_on_to']);
  });

  it('is none for a list without a range of days', () => {
    expect(dateKeys([{ key: 'name', label: 'Name' }] as DataTableColumn<never>[])).toBeUndefined();
  });
});
