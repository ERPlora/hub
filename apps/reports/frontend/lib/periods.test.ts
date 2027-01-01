import { describe, expect, it } from 'vitest';

import { customPeriodError, PERIOD_KEYS, periodText, samePeriod } from './periods';

describe('report periods', () => {
  it('offers every period of the server, including all time and custom dates', () => {
    expect(PERIOD_KEYS).toEqual([
      'today', 'yesterday', 'last_7_days', 'last_30_days', 'this_week', 'last_week', 'this_month', 'last_month',
      'this_year', 'last_year', 'custom', '',
    ]);
  });

  it('requires both custom days in the right order', () => {
    expect(customPeriodError('custom', '', '')).toBe(true);
    expect(customPeriodError('custom', '2026-12-05', '2026-12-01')).toBe(true);
    expect(customPeriodError('custom', '2026-12-01', '2026-12-05')).toBe(false);
    expect(customPeriodError('this_month', '', '')).toBe(false);
  });
});

const t = (key: string) => ({ 'reports.periods.today': 'Hoy', 'reports.periods.all': 'Todo' })[key] ?? key;

describe('periodText', () => {
  it('names a period by its name, and custom days by the days in the person’s language', () => {
    expect(periodText({ period: 'today', period_from: null, period_to: null }, t, 'es')).toBe('Hoy');
    expect(periodText({ period: '', period_from: null, period_to: null }, t, 'es')).toBe('Todo');
    expect(periodText({ period: 'custom', period_from: '2026-12-05', period_to: '2026-12-05' }, t, 'es')).toBe('5 dic 2026');
    expect(periodText({ period: 'custom', period_from: '2026-12-01', period_to: '2026-12-05' }, t, 'es')).toBe('1–5 dic 2026');
  });

  it('tells a period apart by its key and by each of its days', () => {
    const december = { period: 'custom', period_from: '2026-12-01', period_to: '2026-12-31' } as const;
    expect(samePeriod(december, { ...december })).toBe(true);
    expect(samePeriod(december, { ...december, period_to: '2026-12-15' })).toBe(false);
    expect(samePeriod(december, { ...december, period_from: '2026-12-02' })).toBe(false);
    expect(samePeriod({ period: 'last_month', period_from: null, period_to: null }, december)).toBe(false);
    expect(samePeriod({ period: 'last_month', period_from: null, period_to: null }, { period: 'this_month', period_from: null, period_to: null })).toBe(false);
  });
});
