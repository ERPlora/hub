import { describe, expect, it } from 'vitest';

import { customPeriodError, PERIOD_KEYS } from './periods';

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
