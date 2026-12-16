import { afterEach, describe, expect, it, vi } from 'vitest';

import { currentExpensePeriod, expensePeriod, expenseRange } from '../lib/expensePeriod';
import { HOME_PERIOD_KEY, useHomePeriod } from './useHomePeriod';

function memory(initial?: string) {
  const kept = new Map<string, string>(initial === undefined ? [] : [[HOME_PERIOD_KEY, initial]]);
  return { getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, value: string) => void kept.set(key, value), kept };
}

const now = currentExpensePeriod();

describe('useHomePeriod', () => {
  afterEach(() => vi.restoreAllMocks());

  it('opens on the month in course when this device chose nothing yet', () => {
    expect(useHomePeriod(memory()).selection.value).toEqual(now);
  });

  it.each([
    ['quarter', expensePeriod('quarter', now.year, Math.floor((now.index - 1) / 3) + 1)],
    ['half', expensePeriod('half', now.year, now.index <= 6 ? 1 : 2)],
    ['year', expensePeriod('year', now.year)],
  ])('opens on the %s in course when that kind is the last one chosen here', (kind, expected) => {
    expect(useHomePeriod(memory(kind)).selection.value).toEqual(expected);
  });

  it('keeps the kind chosen, never the period moved to with the arrows', () => {
    const storage = memory();
    const home = useHomePeriod(storage);
    home.choose(expensePeriod('quarter', 2025, 2));
    expect(home.selection.value.period).toBe('2025-Q2');
    expect(storage.kept.get(HOME_PERIOD_KEY)).toBe('quarter');
    expect(useHomePeriod(storage).selection.value.kind).toBe('quarter');
  });

  it('shows the dates chosen for the visit and keeps the kind it had, so the Home never reopens on old dates', () => {
    const storage = memory('year');
    const home = useHomePeriod(storage);
    home.choose(expenseRange('2026-07-01', '2027-06-30'));
    expect(home.selection.value.period).toBe('2026-07-01/2027-06-30');
    expect(storage.kept.get(HOME_PERIOD_KEY)).toBe('year');
    expect(useHomePeriod(memory('range')).selection.value).toEqual(now);
  });

  it('ignores a choice of no period and a kept value it does not know', () => {
    const home = useHomePeriod(memory('fortnight'));
    expect(home.selection.value).toEqual(now);
    home.choose(null);
    expect(home.selection.value).toEqual(now);
  });

  it('works for the visit on a browser that keeps nothing', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const refusing = {
      getItem: () => { throw new Error('denied'); },
      setItem: () => { throw new Error('full'); },
    };
    const home = useHomePeriod(refusing);
    expect(home.selection.value).toEqual(now);
    home.choose(expensePeriod('year', now.year));
    expect(home.selection.value.kind).toBe('year');
    expect(warn).toHaveBeenCalledOnce();
  });
});
