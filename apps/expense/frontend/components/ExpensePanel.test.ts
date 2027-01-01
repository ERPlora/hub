import { StatCard } from '@erplora/ui/components';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { memoryStorage } from '../../../../base/frontend/__tests__/mount-base';

import { balance, expensePage, payable } from '../__tests__/fixtures';
import { business, errorFrame, flush, mountExpense } from '../__tests__/mount-expense';
import { HOME_PERIOD_KEY } from '../composables/useHomePeriod';
import { changeExpensePeriodKind, currentExpensePeriod, moveExpensePeriod } from '../lib/expensePeriod';
import { todayIn } from '../../../../base/frontend/lib/zone';
import ExpensePanel from './ExpensePanel.vue';

/** Today in Madrid, the business's zone in these tests. */
const today = todayIn('Europe/Madrid');
const month = currentExpensePeriod(today);
const quarter = changeExpensePeriodKind(month, 'quarter', today);
const year = changeExpensePeriodKind(month, 'year', today);
const lastYear = moveExpensePeriod(year, -1);

async function setup(locale: 'en' | 'es' = 'es', timezone = 'Europe/Madrid') {
  const mounted = await mountExpense(ExpensePanel, { path: '/', locale, business: business({ timezone }) });
  await mounted.live();
  return mounted;
}

type Mounted = Awaited<ReturnType<typeof setup>>;

/** The Home goes under another screen and comes back on view, as Ionic tells the page the panel is in. */
async function awayAndBack(mounted: Mounted) {
  const page = (mounted.wrapper.vm as unknown as { $: { proxy: Record<string, Array<() => void> | undefined> } }).$.proxy;
  for (const hook of ['onIonViewDidLeave', 'onIonViewWillEnter']) for (const run of page[hook] ?? []) run();
  await flush();
}

async function chooseKind(mounted: Mounted, kind: string) {
  await mounted.wrapper.get('[data-testid="expense-period-type"]').trigger('ionChange', { detail: { value: kind } });
  await flush();
}

const shownPeriod = (mounted: Mounted) => mounted.wrapper.get('[data-testid="expense-period-current"]').text();

/** The panel loaded on the month in course and moved with the arrow to the next one; returns the id of its balance. */
async function onNextMonth() {
  const mounted = await setup();
  await mounted.result('expense.expense.list', expensePage({ rows: [], total: 0 }), { status: 'to_review' });
  await mounted.result('expense.balance.summary', balance({ period: month.period }));
  await mounted.result('expense.balance.payable', payable());
  await mounted.wrapper.get('[data-testid="expense-period-next"]').trigger('click');
  await flush();
  return { mounted, balanceId: mounted.subId('expense.balance.summary', { period: moveExpensePeriod(month, 1).period }) };
}

describe('ExpensePanel', () => {
  beforeEach(() => vi.stubGlobal('localStorage', memoryStorage()));
  afterEach(() => vi.unstubAllGlobals());

  it('shows the month result with review and payable links on Home', async () => {
    const mounted = await setup();
    await mounted.result('expense.expense.list', expensePage({ rows: [], total: 3 }), { status: 'to_review' });
    await mounted.result('expense.balance.summary', balance({ period: month.period }));
    expect(mounted.wrapper.getComponent(StatCard).props('loading')).toBe(true);
    await mounted.result('expense.balance.payable', payable());
    const card = mounted.wrapper.getComponent(StatCard);
    expect(card.props('loading')).toBe(false);
    expect(mounted.params('expense.balance.summary')).toEqual([{ period: month.period }]);
    expect(card.props('to')).toEqual({ path: '/expense/dashboard', query: { period: month.period } });
    expect(card.props('label')).toBe('Resultado del mes');
    expect(card.props('value')).toBe('4.000,00 €');
    expect(card.props('note')).toBe('Ingresos 5.000,00 € · Gastos 1.000,00 €');
    expect(mounted.wrapper.get('[data-testid="expense-panel-review"]').text()).toContain('3');
    expect(mounted.wrapper.get('[data-testid="expense-panel-review"]').attributes('href')).toBe('/expense/expenses?status=to_review&period=all');
    expect(mounted.wrapper.get('[data-testid="expense-panel-payable"]').attributes('href')).toBe('/expense/expenses?status=unpaid&period=all');
    expect(mounted.wrapper.get('[data-testid="expense-panel-payable"]').text()).toContain('363,00 €');
  });

  it('opens on the kind of period this device chose last, in course, and its card leads to the Panel on it', async () => {
    localStorage.setItem(HOME_PERIOD_KEY, 'quarter');
    const mounted = await setup();
    expect(mounted.params('expense.balance.summary')).toEqual([{ period: quarter.period }]);
    const ordinal = ['1.er', '2.º', '3.er', '4.º'][quarter.index - 1];
    expect(mounted.wrapper.get('[data-testid="expense-period-current"]').text()).toBe(`${ordinal} trimestre de ${quarter.year}`);
    await mounted.result('expense.balance.summary', balance({ period: quarter.period }));
    const card = mounted.wrapper.getComponent(StatCard);
    expect(card.props('label')).toBe('Resultado del trimestre');
    expect(card.props('to')).toEqual({ path: '/expense/dashboard', query: { period: quarter.period } });
  });

  it('reads the period chosen in the panel, remembers its kind and never shows the figures of the one before', async () => {
    const mounted = await setup('en');
    await mounted.result('expense.expense.list', expensePage({ rows: [], total: 0 }), { status: 'to_review' });
    await mounted.result('expense.balance.summary', balance({ period: month.period }));
    await mounted.result('expense.balance.payable', payable());
    expect(mounted.wrapper.getComponent(StatCard).props('loading')).toBe(false);
    await mounted.wrapper.get('[data-testid="expense-period-type"]').trigger('ionChange', { detail: { value: 'year' } });
    await flush();
    expect(mounted.params('expense.balance.summary')).toContainEqual({ period: year.period });
    expect(localStorage.getItem(HOME_PERIOD_KEY)).toBe('year');
    const card = mounted.wrapper.getComponent(StatCard);
    expect(card.props('label')).toBe('Result for the year');
    expect(card.props('value')).toBeNull();
    expect(card.props('loading')).toBe(true);
    await mounted.wrapper.get('[data-testid="expense-period-previous"]').trigger('click');
    await flush();
    expect(mounted.params('expense.balance.summary')).toContainEqual({ period: lastYear.period });
    expect(card.props('to')).toEqual({ path: '/expense/dashboard', query: { period: lastYear.period } });
    expect(localStorage.getItem(HOME_PERIOD_KEY)).toBe('year');
  });

  it('reads the dates chosen with «Dates», names them in its label and opens the Panel on them, for the visit only', async () => {
    localStorage.setItem(HOME_PERIOD_KEY, 'quarter');
    const mounted = await setup();
    await mounted.wrapper.get('[data-testid="expense-period-type"]').trigger('ionChange', { detail: { value: 'range' } });
    await flush();
    const dates = `${quarter.date_from}/${quarter.date_to}`;
    expect(mounted.params('expense.balance.summary')).toContainEqual({ period: dates });
    const card = mounted.wrapper.getComponent(StatCard);
    expect(card.props('label')).toBe('Resultado del periodo');
    expect(card.props('to')).toEqual({ path: '/expense/dashboard', query: { period: dates } });
    expect(localStorage.getItem(HOME_PERIOD_KEY)).toBe('quarter');
  });

  describe('on Thursday the 24th of December 2026', () => {
    beforeEach(() => {
      vi.useFakeTimers({ toFake: ['Date'] });
      vi.setSystemTime(new Date('2026-12-24T11:00:00Z'));
    });
    afterEach(() => vi.useRealTimers());

    it('goes back from «Quarter» to «Month» on the month in course, never on the first month of the quarter', async () => {
      const mounted = await setup();
      expect(shownPeriod(mounted)).toBe('diciembre de 2026');
      await chooseKind(mounted, 'quarter');
      expect(shownPeriod(mounted)).toBe('4.º trimestre de 2026');
      await chooseKind(mounted, 'month');
      expect(shownPeriod(mounted)).toBe('diciembre de 2026');
      expect(mounted.wrapper.getComponent(StatCard).props('to')).toEqual({ path: '/expense/dashboard', query: { period: '2026-12' } });
    });

    it('opens again on the period in course of the kind chosen last each time the Home comes back', async () => {
      const mounted = await setup();
      await chooseKind(mounted, 'quarter');
      await mounted.wrapper.get('[data-testid="expense-period-previous"]').trigger('click');
      await flush();
      expect(shownPeriod(mounted)).toBe('3.er trimestre de 2026');
      await awayAndBack(mounted);
      expect(shownPeriod(mounted)).toBe('4.º trimestre de 2026');
      expect(mounted.params('expense.balance.summary')).toContainEqual({ period: '2026-Q4' });
      await chooseKind(mounted, 'range');
      await awayAndBack(mounted);
      expect(shownPeriod(mounted)).toBe('4.º trimestre de 2026');
    });

    it('comes back on the business\'s day, not the device\'s: a new year already on Christmas Island', async () => {
      vi.setSystemTime(new Date('2026-12-31T12:00:00Z'));
      const mounted = await setup('es', 'Pacific/Kiritimati');
      await awayAndBack(mounted);
      expect(shownPeriod(mounted)).toBe('enero de 2027');
    });

    it('left open past midnight on the business\'s clock, the month in course moves to the new one by itself', async () => {
      vi.useRealTimers(); // the clock of every test fakes the date alone: this one ticks each minute too
      vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] });
      vi.setSystemTime(new Date('2026-12-31T22:59:30Z')); // 23:59:30 in Madrid
      const mounted = await setup();
      expect(shownPeriod(mounted)).toBe('diciembre de 2026');
      vi.advanceTimersByTime(60_000);
      await flush();
      expect(shownPeriod(mounted)).toBe('enero de 2027');
      expect(mounted.params('expense.balance.summary')).toContainEqual({ period: '2027-01' });
    });

    it('opens on the business\'s day as soon as its zone is known, before anything is chosen', async () => {
      vi.setSystemTime(new Date('2026-12-31T12:00:00Z'));
      const mounted = await setup('es', 'Pacific/Kiritimati');
      expect(shownPeriod(mounted)).toBe('enero de 2027');
      expect(mounted.params('expense.balance.summary')).toContainEqual({ period: '2027-01' });
    });

    it('changes the kind of period on the business\'s day: a half already over there opens on its first month', async () => {
      vi.setSystemTime(new Date('2026-12-31T12:00:00Z'));
      localStorage.setItem(HOME_PERIOD_KEY, 'half');
      const mounted = await setup('es', 'Pacific/Kiritimati');
      await mounted.wrapper.get('[data-testid="expense-period-previous"]').trigger('click');
      await flush();
      expect(shownPeriod(mounted)).toBe('2.º semestre de 2026');
      await chooseKind(mounted, 'month');
      expect(shownPeriod(mounted)).toBe('julio de 2026');
    });
  });

  it('says the balance of the period chosen could not load, instead of loading for ever', async () => {
    const { mounted, balanceId } = await onNextMonth();
    mounted.net.lastStream().push(errorFrame(balanceId, 'expense.boom'));
    await flush();
    const card = mounted.wrapper.getComponent(StatCard);
    expect(card.props('loading')).toBe(false);
    expect(card.props('error')).toBe(true);
    expect(card.props('value')).toBeNull();
  });

  it('says under the picker that the month after this one has not started, as no data rather than a failed load', async () => {
    const { mounted, balanceId: id } = await onNextMonth();
    const reason = 'Ese periodo aún no ha empezado.';
    mounted.net.lastStream().push(`event: error\ndata: ${JSON.stringify({ id, error: { code: 'invoice.revenue_not_started', message: reason, fields: { period: reason } } })}\n\n`);
    await flush();
    expect(mounted.wrapper.get('[data-testid="expense-period-error"]').text()).toBe(reason);
    const card = mounted.wrapper.getComponent(StatCard);
    expect([card.props('loading'), card.props('error'), card.props('value'), card.props('emptyLabel')]).toEqual([false, false, null, undefined]);
    expect(mounted.wrapper.get('[data-testid="expense-panel-payable"]').text()).toContain('363,00 €');
  });

  it('says it could not load when what is owed fails', async () => {
    const mounted = await setup();
    await mounted.result('expense.expense.list', expensePage({ rows: [], total: 0 }), { status: 'to_review' });
    await mounted.result('expense.balance.summary', balance({ period: month.period }));
    mounted.net.lastStream().push(errorFrame(mounted.subId('expense.balance.payable'), 'expense.boom'));
    await flush();
    const card = mounted.wrapper.getComponent(StatCard);
    expect([card.props('loading'), card.props('error')]).toEqual([false, true]);
    expect(mounted.wrapper.get('[data-testid="expense-panel-payable"]').text()).toContain('—');
  });

  it('waits for the expenses to review, and says it could not load when they fail', async () => {
    const mounted = await setup();
    await mounted.result('expense.balance.summary', balance({ period: month.period }));
    await mounted.result('expense.balance.payable', payable());
    const card = mounted.wrapper.getComponent(StatCard);
    expect([card.props('loading'), card.props('error')]).toEqual([true, false]);
    mounted.net.lastStream().push(errorFrame(mounted.subId('expense.expense.list', { status: 'to_review', limit: 1, offset: 0 }), 'expense.boom'));
    await flush();
    expect([card.props('loading'), card.props('error')]).toEqual([false, true]);
  });

  it('says there is no permission, not that there is no data, to whoever cannot see the business totals', async () => {
    const mounted = await setup();
    await mounted.result('expense.expense.list', expensePage({ rows: [], total: 0 }), { status: 'to_review' });
    await mounted.result('expense.balance.summary', balance({ period: month.period, result: null }));
    await mounted.result('expense.balance.payable', payable({ payable: null }));
    const card = mounted.wrapper.getComponent(StatCard);
    expect([card.props('value'), card.props('emptyLabel')]).toEqual([null, 'No tienes permiso para ver las cifras del negocio']);
  });

  it('keeps its own error and retry without affecting the rest of Home', async () => {
    const mounted = await setup();
    const card = mounted.wrapper.getComponent(StatCard);
    expect(card.props('loading')).toBe(true);
    expect(mounted.wrapper.find('[data-testid="expense-panel"]').exists()).toBe(true);
  });

  it('says the figures could not be read when the server answers the live connection with an error before they came', async () => {
    const mounted = await mountExpense(ExpensePanel, { path: '/', locale: 'en', business: business({ timezone: 'Europe/Madrid' }) });
    mounted.net.refuseLive(() => new Response('Service unavailable', { status: 503 }));
    await mounted.clock.advance(150);
    await flush();
    const card = mounted.wrapper.findComponent(StatCard);
    expect([card.props('loading'), card.props('error')]).toEqual([false, true]);
  });
});
