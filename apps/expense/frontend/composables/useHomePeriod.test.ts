import { mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, nextTick, ref, type Ref } from 'vue';

import { currentExpensePeriod, expensePeriod, expenseRange } from '../lib/expensePeriod';
import { HOME_PERIOD_KEY, useHomePeriod } from './useHomePeriod';

type Storage = Parameters<typeof useHomePeriod>[1];

/** The Home as Ionic's outlet renders it, with a panel that follows the period; `away` leaves it and comes back. */
function onHome(storage: Storage, today: () => string) {
  const home = ref<Record<string, unknown> | null>(null);
  let period: ReturnType<typeof useHomePeriod> | undefined;
  const Panel = defineComponent(() => {
    period = useHomePeriod(today, storage);
    return () => h('span');
  });
  const Home = defineComponent(() => () => h('main', [h(Panel)]));
  const Outlet = defineComponent(function IonRouterOutlet() {
    return () => h(Home, { ref: home });
  });
  mount(Outlet);
  const fire = (screen: Ref<Record<string, unknown> | null>, hook: string) => {
    for (const run of (screen.value?.[hook] as Array<() => void> | undefined) ?? []) run();
  };
  return {
    period: period as ReturnType<typeof useHomePeriod>,
    away: () => {
      fire(home, 'onIonViewDidLeave');
      fire(home, 'onIonViewWillEnter');
    },
  };
}

function memory(initial?: string) {
  const kept = new Map<string, string>(initial === undefined ? [] : [[HOME_PERIOD_KEY, initial]]);
  return { getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, value: string) => void kept.set(key, value), kept };
}

/** The business's day the panel is given. */
const DAY = () => '2026-12-24';
const now = currentExpensePeriod(DAY());

/** A browser that keeps nothing: it refuses to read and to write. */
const refusing = {
  getItem: () => { throw new Error('denied'); },
  setItem: () => { throw new Error('full'); },
};

describe('useHomePeriod', () => {
  afterEach(() => vi.restoreAllMocks());

  it('opens on the month in course when this device chose nothing yet', () => {
    expect(useHomePeriod(DAY, memory()).selection.value).toEqual(now);
  });

  it.each([
    ['quarter', expensePeriod('quarter', now.year, Math.floor((now.index - 1) / 3) + 1)],
    ['half', expensePeriod('half', now.year, now.index <= 6 ? 1 : 2)],
    ['year', expensePeriod('year', now.year)],
  ])('opens on the %s in course when that kind is the last one chosen here', (kind, expected) => {
    expect(useHomePeriod(DAY, memory(kind)).selection.value).toEqual(expected);
  });

  it('keeps the kind chosen, never the period moved to with the arrows', () => {
    const storage = memory();
    const home = useHomePeriod(DAY, storage);
    home.choose(expensePeriod('quarter', 2025, 2));
    expect(home.selection.value.period).toBe('2025-Q2');
    expect(storage.kept.get(HOME_PERIOD_KEY)).toBe('quarter');
    expect(useHomePeriod(DAY, storage).selection.value.kind).toBe('quarter');
  });

  it('shows the dates chosen for the visit and keeps the kind it had, so the Home never reopens on old dates', () => {
    const storage = memory('year');
    const home = useHomePeriod(DAY, storage);
    home.choose(expenseRange('2026-07-01', '2027-06-30'));
    expect(home.selection.value.period).toBe('2026-07-01/2027-06-30');
    expect(storage.kept.get(HOME_PERIOD_KEY)).toBe('year');
    expect(useHomePeriod(DAY, memory('range')).selection.value).toEqual(now);
  });

  it('ignores a choice of no period and a kept value it does not know', () => {
    const home = useHomePeriod(DAY, memory('fortnight'));
    expect(home.selection.value).toEqual(now);
    home.choose(null);
    expect(home.selection.value).toEqual(now);
  });

  it('opens on the period in course on the day it is given, the business\'s', () => {
    expect(useHomePeriod(() => '2027-01-01', memory()).selection.value.period).toBe('2027-01');
    expect(useHomePeriod(() => '2027-01-01', memory('half')).selection.value.period).toBe('2027-H1');
  });

  it('follows the day while nothing is chosen, so it opens on the business\'s once its zone is known', async () => {
    const today = ref('2026-12-31');
    const home = useHomePeriod(() => today.value, memory('quarter'));
    today.value = '2027-01-01';
    await nextTick();
    expect(home.selection.value.period).toBe('2027-Q1');
    home.choose(expensePeriod('quarter', 2025, 2));
    today.value = '2027-04-01';
    await nextTick();
    expect(home.selection.value.period).toBe('2025-Q2');
  });

  it('starts a new visit when the Home comes back: the period in course of the kind chosen last', () => {
    const { period, away } = onHome(memory(), () => '2026-12-24');
    period.choose(expensePeriod('quarter', 2026, 4));
    period.choose(expensePeriod('quarter', 2025, 2));
    away();
    expect(period.selection.value.period).toBe('2026-Q4');
    period.choose(expenseRange('2026-07-01', '2027-06-30'));
    away();
    expect(period.selection.value.period).toBe('2026-Q4');
  });

  it('comes back on the day it is then, so a Home left open into a new month opens on that month', () => {
    let today = '2026-12-31';
    const { period, away } = onHome(memory(), () => today);
    expect(period.selection.value.period).toBe('2026-12');
    today = '2027-01-01';
    away();
    expect(period.selection.value.period).toBe('2027-01');
  });

  it('keeps the kind chosen for the visits of a browser that keeps nothing', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const { period, away } = onHome(refusing, () => '2026-12-24');
    period.choose(expensePeriod('year', 2025));
    away();
    expect(period.selection.value.period).toBe('2026');
  });

  it('works for the visit on a browser that keeps nothing', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const home = useHomePeriod(DAY, refusing);
    expect(home.selection.value).toEqual(now);
    home.choose(expensePeriod('year', now.year));
    expect(home.selection.value.kind).toBe('year');
    expect(warn).toHaveBeenCalledOnce();
  });
});
