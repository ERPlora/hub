// The period of a tips screen: «Today» to begin with, «7 days» or «30 days», counted back from the business's day on
// its clock, which turns at midnight by itself while the screen stays open; anything else picked leaves the period as
// it was.
import { describe, expect, it, vi } from 'vitest';
import { defineComponent, h } from 'vue';

import { flush } from '../../../../base/frontend/__tests__/mount-in-shell';
import { mountTip, onTheTwentyFifth } from '../__tests__/mount-tip';
import { usePeriod } from './usePeriod';

let period: ReturnType<typeof usePeriod>;

const Host = defineComponent({
  setup() {
    period = usePeriod();
    return () => h('p', JSON.stringify(period.bounds.value));
  },
});

onTheTwentyFifth();

async function setup(path = '/tip/tips') {
  const m = await mountTip(Host, { path });
  await m.live();
  return m;
}

describe('usePeriod', () => {
  it('starts on today, the business’s day, asking nothing', async () => {
    const s = await setup();
    expect(period.period.value).toBe('today');
    expect(period.bounds.value).toEqual({ date_from: '2026-11-25', date_to: '2026-11-25' });
    expect(period.today.value).toBe('2026-11-25');
    expect(s.sent()).toEqual([]);
  });

  it('counts 7 and 30 days back from it', async () => {
    await setup();
    period.pick('week');
    await flush();
    expect(period.bounds.value).toEqual({ date_from: '2026-11-19', date_to: '2026-11-25' });
    period.pick('month');
    await flush();
    expect(period.bounds.value).toEqual({ date_from: '2026-10-27', date_to: '2026-11-25' });
  });

  it('left open past midnight on the business’s clock, it moves to the new day by itself', async () => {
    vi.useRealTimers(); // the clock of every test fakes the date alone: this one ticks each minute too
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] });
    vi.setSystemTime(new Date('2026-11-25T22:59:30Z')); // 23:59:30 in Madrid
    await setup();
    expect(period.bounds.value).toEqual({ date_from: '2026-11-25', date_to: '2026-11-25' });
    vi.advanceTimersByTime(60_000);
    await flush();
    expect(period.bounds.value).toEqual({ date_from: '2026-11-26', date_to: '2026-11-26' });
  });

  it('keeps the period when something else is picked', async () => {
    await setup();
    period.pick('all');
    expect(period.period.value).toBe('today');
  });

  it('is in the address: a pick writes it, «Today» leaves it clean, and a reload or a link opens on it', async () => {
    const s = await setup('/tip/tips?search=ana');
    period.pick('week');
    await flush();
    expect(s.router.currentRoute.value.query).toEqual({ search: 'ana', period: 'week' });
    period.pick('today');
    await flush();
    expect(s.router.currentRoute.value.query).toEqual({ search: 'ana' });
    await setup('/tip/tips?period=month');
    expect([period.period.value, period.bounds.value]).toEqual(['month', { date_from: '2026-10-27', date_to: '2026-11-25' }]);
  });
});
