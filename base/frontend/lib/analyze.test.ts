import type { DataTableColumn, DataTableFilterField } from '@erplora/ui/components';
import { describe, expect, it } from 'vitest';

import { filterTexts, reportPeriod } from './analyze';

const DATES = ['date_from', 'date_to'] as const;

describe('reportPeriod', () => {
  it('makes a range of the list with both days the report’s period, leaving the days out of its filters', () => {
    const params = { date_from: '2026-12-01', date_to: '2026-12-05', status: 'completed' };
    expect(reportPeriod(params, DATES)).toEqual({
      params: { status: 'completed' },
      period: { period: 'custom', period_from: '2026-12-01', period_to: '2026-12-05' },
    });
  });

  it('takes the list’s named period while it rules, so «Today» stays today when the report is opened again', () => {
    const params = { date_from: '2026-12-05', date_to: '2026-12-05', payment_method_name: 'Card' };
    expect(reportPeriod(params, DATES, 'today')).toEqual({ params: { payment_method_name: 'Card' }, period: { period: 'today' } });
    expect(reportPeriod({ status: 'paid' }, DATES, '')).toEqual({ params: { status: 'paid' }, period: { period: '' } });
  });

  it('is the whole time for a dated list without days, and a range open at one end stays a filter', () => {
    expect(reportPeriod({ status: 'open' }, ['opened_from', 'opened_to'])).toEqual({ params: { status: 'open' }, period: { period: '' } });
    expect(reportPeriod({ date_to: '2026-12-05' }, DATES)).toEqual({ params: { date_to: '2026-12-05' }, period: { period: '' } });
  });

  it('sends no period for a list without dates: the report keeps its own', () => {
    expect(reportPeriod({ search: 'café' })).toEqual({ params: { search: 'café' }, period: {} });
  });
});

const t = (key: string) => ({ 'base.analyze.yes': 'Yes', 'base.analyze.no': 'No' })[key] ?? key;

const COLUMNS: DataTableColumn[] = [
  { key: 'created_at', label: 'Date', filter: { type: 'daterange', keys: ['date_from', 'date_to'] } },
  { key: 'number', label: 'Number', filter: { type: 'text' } },
  { key: 'payment_method_name', label: 'Payment', filter: { type: 'lookup', load: async () => [] } },
  { key: 'status', label: 'Status', filter: { type: 'select', options: [{ value: 'completed', label: 'Completed' }] } },
  { key: 'total', label: 'Total', filter: { type: 'range', amount: true, keys: ['total_min', 'total_max'] } },
  { key: 'customer', label: 'Customer' },
];
const FIELDS: DataTableFilterField[] = [
  { key: 'is_active', label: 'Active', type: 'boolean' },
  { key: 'birthday', label: 'Birthday', type: 'date' },
];

describe('filterTexts', () => {
  it('names each filter set as the list shows it, by its column: an option by its label, never its key', () => {
    const filters = { payment_method_name: 'Card', status: 'completed', number: '0007', total_min: '10', total_max: '50,5' };
    const labels = { Card: 'Tarjeta' };
    expect(filterTexts([...COLUMNS, ...FIELDS], filters, { locale: 'es', t, labels })).toEqual([
      'Number: 0007',
      'Payment: Tarjeta',
      'Status: Completed',
      'Total: 10 – 50,5',
    ]);
  });

  it('says an open end of a range, the days in the person’s language, and a yes or a no', () => {
    const filters = { total_max: '50', date_from: '2026-12-01', is_active: 'false', birthday: '2026-12-05' };
    expect(filterTexts([...COLUMNS, ...FIELDS], filters, { locale: 'es', t })).toEqual([
      'Date ≥ 1 dic 2026',
      'Total ≤ 50',
      'Active: No',
      'Birthday: 5 dic 2026',
    ]);
  });

  it('leaves out a range of days with both ends, which is the report’s period, and what it cannot name shows as it came', () => {
    const filters = { date_from: '2026-12-01', date_to: '2026-12-05', payment_method_name: 'Bizum' };
    expect(filterTexts(COLUMNS, filters, { locale: 'en', t })).toEqual(['Payment: Bizum']);
  });
});
