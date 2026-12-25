// The period of the Sales screen (SALE-F28): «Today», «7 days», «30 days» or «All», counted back from
// the business day, both ends included; the server filters by business day (`date_from`, `date_to`).
import { describe, expect, it } from 'vitest';

import { PERIODS, periodBounds } from './period';

describe('periodBounds', () => {
  it('offers Today, 7 days, 30 days and All, in that order', () => {
    expect(PERIODS).toEqual(['today', 'week', 'month', 'all']);
  });

  it('counts back from the business day, both ends included', () => {
    expect(periodBounds('today', '2026-10-14')).toEqual({ date_from: '2026-10-14', date_to: '2026-10-14' });
    expect(periodBounds('week', '2026-10-14')).toEqual({ date_from: '2026-10-08', date_to: '2026-10-14' });
    expect(periodBounds('month', '2026-10-14')).toEqual({ date_from: '2026-09-15', date_to: '2026-10-14' });
  });

  it('«All» has no bounds', () => {
    expect(periodBounds('all', '2026-10-14')).toEqual({});
  });

  it('crosses months, years and a DST change without slipping a day', () => {
    expect(periodBounds('week', '2026-03-02')).toEqual({ date_from: '2026-02-24', date_to: '2026-03-02' });
    expect(periodBounds('month', '2027-01-10')).toEqual({ date_from: '2026-12-12', date_to: '2027-01-10' });
    expect(periodBounds('week', '2026-10-27')).toEqual({ date_from: '2026-10-21', date_to: '2026-10-27' });
  });
});
