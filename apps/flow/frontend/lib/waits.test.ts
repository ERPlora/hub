// How long a wait lasts, as a person says it (WORKBOOK FLOW-F12): an amount and its unit.
import { describe, expect, it } from 'vitest';

import { delayParts, secondsOf } from './waits';

describe('waits', () => {
  it('in the largest unit that divides them', () => {
    expect(delayParts(86400)).toEqual({ amount: 1, unit: 'days' });
    expect(delayParts(7200)).toEqual({ amount: 2, unit: 'hours' });
    expect(delayParts(90 * 60)).toEqual({ amount: 90, unit: 'minutes' });
    expect(secondsOf(3, 'days')).toBe(259200);
    expect(secondsOf(1, 'minutes')).toBe(60);
  });
});
