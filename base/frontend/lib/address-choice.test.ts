// A choice a list makes beside its table's filters (Taxes' Status, the segment of the room's checks) kept in the address
// under its own parameter: a reload, Back or a link shows the list as it was left. The first value is the one it begins
// with and leaves the address clean, and what else the address says of the list stays.
import { mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, type Ref, ref } from 'vue';

import { browserAt } from '../__tests__/browser-history';
import { useAddressChoice, useAddressDay, useAddressValue } from './address-choice';

const STATES = ['active', 'inactive', 'all'] as const;
const LIST = '/tax/rules';
const settle = () => new Promise((resolve) => setTimeout(resolve));

async function at(address: string) {
  const { router } = await browserAt(address);
  let choice!: Ref<string>;
  mount(defineComponent({ setup: () => ((choice = useAddressChoice('status', STATES)), () => h('div')) }), { global: { plugins: [router] } });
  return { router, choice, address: () => router.currentRoute.value.fullPath };
}

afterEach(() => vi.restoreAllMocks());

describe('useAddressChoice', () => {
  it('reads its value from the address, and the first one when it says none or one that is not offered', async () => {
    expect((await at(`${LIST}?status=inactive`)).choice.value).toBe('inactive');
    expect((await at(LIST)).choice.value).toBe('active');
    expect((await at(`${LIST}?status=archived`)).choice.value).toBe('active');
  });

  it('a pick replaces the entry and keeps the rest of the address; the first value leaves it without the parameter', async () => {
    const s = await at(`${LIST}?search=food&tax_type=vat#top`);
    const push = vi.spyOn(s.router, 'push');
    s.choice.value = 'inactive';
    await settle();
    expect([s.choice.value, s.address()]).toEqual(['inactive', `${LIST}?search=food&tax_type=vat&status=inactive#top`]);
    s.choice.value = 'active';
    await settle();
    expect([s.choice.value, s.address()]).toEqual(['active', `${LIST}?search=food&tax_type=vat#top`]);
    expect(push).not.toHaveBeenCalled();
  });

  it('a screen kept under another one keeps its value, whatever that one’s address says', async () => {
    const s = await at(`${LIST}?status=inactive`);
    expect(s.choice.value).toBe('inactive');
    await s.router.push('/invoice/invoices?status=all');
    expect(s.choice.value).toBe('inactive');
  });
});

const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;

async function onMonth(address: string, fallback: () => string = () => '2026-12') {
  const { router } = await browserAt(address);
  let month!: Ref<string>;
  const screen = defineComponent({ setup: () => ((month = useAddressValue('month', { valid: (said) => MONTH.test(said), fallback })), () => h('div')) });
  mount(screen, { global: { plugins: [router] } });
  return { router, month, address: () => router.currentRoute.value.fullPath };
}

describe('useAddressValue: a value that is not one of a fixed few (a month, a day)', () => {
  it('reads it from the address, and the fallback when it says none or one that is not valid', async () => {
    expect((await onMonth('/attendance/records?month=2026-10')).month.value).toBe('2026-10');
    expect((await onMonth('/attendance/records')).month.value).toBe('2026-12');
    expect((await onMonth('/attendance/records?month=2026-13')).month.value).toBe('2026-12');
  });

  it('follows its fallback while the address says none: the business’s day may arrive after the screen', async () => {
    const today = ref('2026-11');
    const s = await onMonth('/attendance/records', () => today.value);
    today.value = '2026-12';
    expect(s.month.value).toBe('2026-12');
  });

  it('a pick replaces the entry and keeps the rest of the address; the fallback leaves it without the parameter', async () => {
    const s = await onMonth('/attendance/records?status=open&page=2#top');
    const push = vi.spyOn(s.router, 'push');
    s.month.value = '2026-10';
    await settle();
    expect([s.month.value, s.address()]).toEqual(['2026-10', '/attendance/records?status=open&page=2&month=2026-10#top']);
    s.month.value = '2026-12';
    await settle();
    expect([s.month.value, s.address()]).toEqual(['2026-12', '/attendance/records?status=open&page=2#top']);
    expect(push).not.toHaveBeenCalled();
  });

  it('a starting value the address never says (none) is written as taking the parameter away', async () => {
    const { router } = await browserAt('/attendance/records?person=m7&page=2');
    let person!: Ref<string>;
    mount(defineComponent({ setup: () => ((person = useAddressValue('person', { valid: (said) => said !== '', fallback: () => '' })), () => h('div')) }), {
      global: { plugins: [router] },
    });
    person.value = '';
    await settle();
    expect([person.value, router.currentRoute.value.fullPath]).toEqual(['', '/attendance/records?page=2']);
  });

  it('a value that is not valid is not written', async () => {
    const s = await onMonth('/attendance/records?month=2026-10');
    s.month.value = 'october';
    await settle();
    expect([s.month.value, s.address()]).toEqual(['2026-10', '/attendance/records?month=2026-10']);
  });

  it('a screen kept under another one keeps its value, whatever that one’s address says', async () => {
    const s = await onMonth('/attendance/records?month=2026-10');
    await s.router.push('/sale/sales?month=2026-01');
    expect(s.month.value).toBe('2026-10');
    s.month.value = '2026-09';
    await settle();
    expect(s.address()).toBe('/sale/sales?month=2026-01');
  });

  it('without a router it is its fallback, and a pick is no error', () => {
    let month!: Ref<string>;
    mount(defineComponent({ setup: () => ((month = useAddressValue('month', { valid: (said) => MONTH.test(said), fallback: () => '2026-12' })), () => h('div')) }));
    month.value = '2026-10';
    expect(month.value).toBe('2026-12');
  });
});

describe('what a pick writes alongside, in the same step', () => {
  const PERIODS = ['today', 'week', 'month'] as const;
  const SALES = '/sale/sales?search=ana&date_from=gte:2026-12-01&date_to=lte:2026-12-07';

  async function onSales(address: string) {
    const { router } = await browserAt(address);
    let period!: Ref<string>;
    const alongside = () => ({ date_from: null, date_to: null });
    mount(defineComponent({ setup: () => ((period = useAddressChoice('period', PERIODS, { alongside })), () => h('div')) }), { global: { plugins: [router] } });
    return { router, period, address: () => router.currentRoute.value.fullPath };
  }

  it('a period leaves the address with the date range it replaces, in one entry', async () => {
    const s = await onSales(SALES);
    const replace = vi.spyOn(s.router, 'replace');
    s.period.value = 'week';
    await settle();
    expect(s.address()).toBe('/sale/sales?search=ana&period=week');
    expect(replace).toHaveBeenCalledTimes(1);
  });

  it('picking the period already shown still takes the date range away', async () => {
    const s = await onSales(SALES);
    s.period.value = 'today';
    await settle();
    expect(s.address()).toBe('/sale/sales?search=ana');
  });

  it('may set other parameters too: a choice and the days that go with it', async () => {
    const { router } = await browserAt('/staff/commissions');
    let period!: Ref<string>;
    const alongside = (next: string) => (next === 'custom' ? { date_from: '2026-12-01', date_to: '2026-12-22' } : { date_from: null, date_to: null });
    mount(defineComponent({ setup: () => ((period = useAddressChoice('period', ['today', 'custom'], { alongside })), () => h('div')) }), { global: { plugins: [router] } });
    period.value = 'custom';
    await settle();
    expect(router.currentRoute.value.fullPath).toBe('/staff/commissions?date_from=2026-12-01&date_to=2026-12-22&period=custom');
    period.value = 'today';
    await settle();
    expect(router.currentRoute.value.fullPath).toBe('/staff/commissions');
  });
});

describe('useAddressDay: a day of the calendar, the business’s today to begin with', () => {
  async function onDay(address: string) {
    const { router } = await browserAt(address);
    let day!: Ref<string>;
    mount(defineComponent({ setup: () => ((day = useAddressDay('date', () => '2026-12-22')), () => h('div')) }), { global: { plugins: [router] } });
    return { router, day, address: () => router.currentRoute.value.fullPath };
  }

  it('reads a real day from the address; one the calendar does not have, or none, is today', async () => {
    expect((await onDay('/reservation/reservations?date=2026-12-23')).day.value).toBe('2026-12-23');
    expect((await onDay('/reservation/reservations?date=2026-02-30')).day.value).toBe('2026-12-22');
    expect((await onDay('/reservation/reservations?date=tomorrow')).day.value).toBe('2026-12-22');
    expect((await onDay('/reservation/reservations')).day.value).toBe('2026-12-22');
  });

  it('another day goes to the address, and today leaves it clean', async () => {
    const s = await onDay('/reservation/reservations');
    s.day.value = '2026-12-23';
    await settle();
    expect(s.address()).toBe('/reservation/reservations?date=2026-12-23');
    s.day.value = '2026-12-22';
    await settle();
    expect(s.address()).toBe('/reservation/reservations');
  });
});
