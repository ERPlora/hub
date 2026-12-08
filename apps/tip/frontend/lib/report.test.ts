// What the report says of each line (TIP-F13): whose it is and its working day on the business's clock.
import { describe, expect, it } from 'vitest';

import type { ReportRowOut } from '../operations';
import { lineName, shiftText } from './report';

const t = (key: string): string =>
  ({
    'tip.list.unassigned': 'Unassigned',
    'tip.report.outside': 'Outside a clocked working day',
    'tip.report.open': 'still open',
  })[key] ?? key;

const SAY = { t, locale: 'es', zone: 'Europe/Madrid' };

const row = (fields: Partial<ReportRowOut> = {}): ReportRowOut => ({
  member_id: 'm-bea',
  member_name: 'Bea Gil',
  shift_id: null,
  clock_in_at: null,
  clock_out_at: null,
  card: 1000,
  cash: 250,
  other: 0,
  total: 1250,
  count: 3,
  ...fields,
});

const SHIFT = row({ shift_id: 's1', clock_in_at: '2026-11-25T08:00:00Z', clock_out_at: '2026-11-25T16:30:00Z' });

describe('a line of the report', () => {
  it('is named by its person; nobody’s is unassigned by person and outside a working day by shift', () => {
    expect(lineName(row(), 'person', t)).toBe('Bea Gil');
    expect(lineName(row({ member_id: null, member_name: '' }), 'person', t)).toBe('Unassigned');
    expect(lineName(row({ member_id: null, member_name: '' }), 'shift', t)).toBe('Outside a clocked working day');
  });

  it('says its working day on the business’s clock, from the clock-in to the clock-out or still open', () => {
    expect(shiftText(SHIFT, SAY)).toBe('25 nov 2026, 9:00 – 17:30');
    expect(shiftText({ ...SHIFT, clock_out_at: null }, SAY)).toBe('25 nov 2026, 9:00 – still open');
    expect(shiftText(row(), SAY)).toBe('—');
  });
});
