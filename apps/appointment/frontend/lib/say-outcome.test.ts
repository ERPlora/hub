// What booking or editing a series did, said in a toast (APPOINTMENT-F12 to F14), from «Repeating» and from the
// agenda alike: it leaves by itself, unless some date was left out, which has to be read.
import { toast } from '@erplora/ui/shell';
import { describe, expect, it } from 'vitest';

import { sayOutcome } from './say-outcome';

describe('sayOutcome', () => {
  it('says a plain success in a toast that leaves by itself', () => {
    sayOutcome({ summary: '3 appointments moved', skipped: [], more: '' });
    expect(toast).toHaveBeenLastCalledWith({ id: 'appointment-series-outcome', message: '3 appointments moved', tone: 'success', duration: undefined });
  });

  it('keeps the toast on screen when a date was left out, with its reason', () => {
    sayOutcome({ summary: '1 could not be moved and keeps its time:', skipped: ['Saturday, September 26, 2026: Blocked.'], more: '' });
    expect(toast).toHaveBeenLastCalledWith({
      id: 'appointment-series-outcome',
      message: '1 could not be moved and keeps its time: Saturday, September 26, 2026: Blocked.',
      tone: 'warning',
      duration: 0,
    });
  });
});
