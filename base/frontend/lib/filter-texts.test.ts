// Each filter a list has set, as the list shows it («Payment: Card»): what the heading of a downloaded PDF and of a
// report opened from the list say.
import type { DataTableColumn, DataTableFilterField } from '@erplora/ui/components';
import { describe, expect, it } from 'vitest';

import { dayRange } from './day-range';
import { filterTexts } from './filter-texts';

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

  it('names the value of a lookup by the option its filter says is selected, when no labels are given', () => {
    const columns: DataTableColumn[] = [
      { key: 'payment_method_name', label: 'Payment', filter: { type: 'lookup', load: async () => [], selected: { value: 'Card', label: 'Tarjeta' } } },
    ];
    expect(filterTexts(columns, { payment_method_name: 'Card' }, { locale: 'es', t })).toEqual(['Payment: Tarjeta']);
    expect(filterTexts(columns, { payment_method_name: 'Cash' }, { locale: 'es', t })).toEqual(['Payment: Cash']);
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

  it('says a range of days with both ends too where nothing else says it: the heading of a downloaded file', () => {
    const filters = { date_from: '2026-12-01', date_to: '2026-12-05', payment_method_name: 'Bizum' };
    expect(filterTexts(COLUMNS, filters, { locale: 'en', t, days: true })).toEqual([`Date: ${dayRange('2026-12-01', '2026-12-05', 'en')}`, 'Payment: Bizum']);
  });
});
