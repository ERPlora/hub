import { BarChart, InlineFeedback, StatCard } from '@erplora/ui/components';
import { describe, expect, it, vi } from 'vitest';

import { balance, expensePage, payable } from '../__tests__/fixtures';
import { errorFrame, flush, mountExpense, subId } from '../__tests__/mount-expense';
import type { BreakdownOut } from '../../../../frontend/generated/operation-types/expense';
import ExpenseBars from './ExpenseBars.vue';
import ExpenseReport from './ExpenseReport.vue';
import ReportRestricted from './ReportRestricted.vue';
import ReportSection from './ReportSection.vue';
import ReviewList from './ReviewList.vue';
import UpcomingList from './UpcomingList.vue';

const BREAKDOWN: BreakdownOut = {
  period: '2026-12', date_from: '2026-12-01', date_to: '2026-12-31',
  categories: [{ category: 'supplies', amount: 100000, count: 2 }, { category: '', amount: 350, count: 1 }],
  upcoming: [{ id: 'e1', supplier_name: 'Iberdrola', number: 'F-1', due_date: '2026-12-20', total: 12100, overdue: true }],
  months: [{ month: '2026-11-01', amount: 50000 }, { month: '2026-12-01', amount: 100350 }],
  suppliers: [{ id: 's1', name: 'Makro', amount: 60000, count: 1 }],
};

async function setup(locale: 'en' | 'es' = 'en', path = '/expense/dashboard?period=2026-12') {
  const mounted = await mountExpense(ExpenseReport, { locale, path });
  await mounted.live();
  return mounted;
}

async function show(mounted: Awaited<ReturnType<typeof setup>>, data = balance({ period: '2026-12' }), breakdown = BREAKDOWN) {
  await mounted.result('expense.balance.summary', data);
  await mounted.result('expense.balance.breakdown', breakdown);
  await mounted.result('expense.expense.list', expensePage({ rows: [], total: 0 }), { status: 'to_review' });
  await mounted.result('expense.balance.payable', payable());
}

/** The server refuses a period that has not started yet: its reason, on the field of the period. */
function refuse(mounted: Awaited<ReturnType<typeof setup>>, period: string, reason = 'That period has not started yet.') {
  const refusal = { code: 'invoice.revenue_not_started', message: reason, fields: { period: reason } };
  for (const op of ['expense.balance.summary', 'expense.balance.breakdown'] as const) {
    const id = subId(mounted.client, op, { period });
    mounted.net.lastStream().push(`event: error\ndata: ${JSON.stringify({ id, error: refusal })}\n\n`);
  }
}

const balanceCards = (mounted: Awaited<ReturnType<typeof setup>>) =>
  mounted.wrapper.findAllComponents(StatCard).filter((card) => card.props('testid')?.startsWith('expense-balance'));

const sections = (mounted: Awaited<ReturnType<typeof setup>>) => mounted.wrapper.findAllComponents(ReportSection);

describe('ExpenseReport', () => {
  it('reads both live balance queries and moves their shared selected period', async () => {
    const s = await setup();
    expect(s.params('expense.balance.summary')).toEqual([{ period: '2026-12' }]);
    expect(s.params('expense.balance.breakdown')).toEqual([{ period: '2026-12' }]);
    expect(s.wrapper.get('[data-testid="expense-period-current"]').text()).toBe('December 2026');
    await s.wrapper.get('[data-testid="expense-period-previous"]').trigger('click');
    await flush();
    expect(s.params('expense.balance.summary')).toContainEqual({ period: '2026-11' });
    expect(s.params('expense.balance.breakdown')).toContainEqual({ period: '2026-11' });
    expect(s.router.currentRoute.value.fullPath).toBe('/expense/dashboard?period=2026-11');
    await s.wrapper.get('[data-testid="expense-period-type"]').trigger('ionChange', { detail: { value: 'year' } });
    await flush();
    expect(s.params('expense.balance.summary')).toContainEqual({ period: '2026' });
  });

  it('reads the balance of the dates chosen and keeps them in the address', async () => {
    const s = await setup();
    await s.wrapper.get('[data-testid="expense-period-type"]').trigger('ionChange', { detail: { value: 'range' } });
    await flush();
    expect(s.router.currentRoute.value.query).toEqual({ period: '2026-12-01/2026-12-31' });
    expect(s.params('expense.balance.summary')).toContainEqual({ period: '2026-12-01/2026-12-31' });
    expect(s.params('expense.balance.breakdown')).toContainEqual({ period: '2026-12-01/2026-12-31' });
  });

  it('opens the list in the same dates and does not repeat them beside their fields', async () => {
    const fiscal = { period: '2025-07-01/2026-06-30', date_from: '2025-07-01', date_to: '2026-06-30' } as const;
    const s = await setup('en', `/expense/dashboard?period=${fiscal.period}`);
    expect(s.params('expense.balance.summary')).toEqual([{ period: fiscal.period }]);
    await show(s, balance(fiscal), { ...BREAKDOWN, ...fiscal });
    expect(s.wrapper.find('.expense-report__range').exists()).toBe(false);
    expect(sections(s)[0].props('to')).toEqual({ path: '/expense/expenses', query: { status: 'confirmed', ...fiscal } });
    expect(s.wrapper.getComponent(ExpenseBars).props('items')[0].to).toEqual({ path: '/expense/expenses', query: { category: 'supplies', ...fiscal } });
  });

  it('opens on the month in course', async () => {
    const s = await setup('en', '/expense/dashboard');
    const [{ period }] = s.params('expense.balance.summary') as { period: string }[];
    expect(period).toMatch(/^\d{4}-\d{2}$/);
  });

  it('lays out the figures, the months, the categories and suppliers, and the queue and due dates, in that order', async () => {
    const s = await setup();
    await show(s);
    expect(s.wrapper.get('.expense-report__range').text()).toBe('12/1/2026 – 12/31/2026');
    expect(sections(s).map((section) => section.props('title'))).toEqual([
      'Expenses by month', 'Expenses by category', 'Suppliers you spent most on', 'Latest to review', 'Upcoming due dates',
    ]);
    const chart = s.wrapper.getComponent(BarChart);
    expect(chart.props()).toMatchObject({ labels: ['Nov', 'Dec'], highlight: 1, loading: false, error: false });
    expect(chart.props('series')).toEqual([{ label: 'Expenses by month', tone: 2, values: [50000, 100350] }]);
    expect(s.wrapper.findComponent(ReviewList).exists()).toBe(true);
    expect(s.wrapper.getComponent(UpcomingList).props('rows')).toEqual(payable().upcoming);
  });

  it('opens the list filtered by a category or a supplier, in the period, and the uncategorised ones nowhere', async () => {
    const s = await setup();
    await show(s);
    const [categories, suppliers] = s.wrapper.findAllComponents(ExpenseBars);
    const period = { period: '2026-12', date_from: '2026-12-01', date_to: '2026-12-31' };
    expect(categories.props('items')).toEqual([
      { key: 'supplies', label: 'Utilities', value: 100000, text: '€1,000.00', to: { path: '/expense/expenses', query: { category: 'supplies', ...period } } },
      { key: 'none', label: 'Uncategorised', value: 350, text: '€3.50', to: undefined },
    ]);
    expect(suppliers.props('items')).toEqual([
      { key: 's1', label: 'Makro', value: 60000, text: '€600.00', to: { path: '/expense/expenses', query: { supplier_id: 's1', ...period } } },
    ]);
    await s.wrapper.get('[data-testid="expense-category-supplies"]').trigger('click');
    await flush();
    expect(s.router.currentRoute.value.query).toEqual({ category: 'supplies', ...period });
  });

  it('opens from each panel the list it summarises', async () => {
    const s = await setup();
    await show(s);
    expect(sections(s).map((section) => [section.props('to'), section.props('linkLabel')])).toEqual([
      [{ path: '/expense/expenses', query: { status: 'confirmed', period: '2026-12', date_from: '2026-12-01', date_to: '2026-12-31' } }, 'Open the expenses of the period'],
      [undefined, undefined],
      [undefined, undefined],
      [{ path: '/expense/expenses', query: { status: 'to_review', period: 'all' } }, 'Open the expenses to review'],
      [{ path: '/expense/expenses', query: { status: 'unpaid', period: 'all' } }, 'Open the expenses pending payment'],
    ]);
  });

  it('never shows the figures of the previous period while the chosen one loads, and keeps what is owed today', async () => {
    const s = await setup();
    await show(s);
    await s.wrapper.get('[data-testid="expense-period-previous"]').trigger('click');
    await flush();
    await s.reopen();
    expect(s.wrapper.get('.expense-report__range').text()).toBe('');
    const loading = Object.fromEntries(balanceCards(s).map((card) => [card.props('testid'), card.props('loading')]));
    expect(loading).toEqual({
      'expense-balance-income': true, 'expense-balance-expenses': true, 'expense-balance-result': true, 'expense-balance-payable': false,
      'expense-balance-vat-output': true, 'expense-balance-vat-input': true, 'expense-balance-vat': true,
    });
    expect(s.wrapper.getComponent(BarChart).props('loading')).toBe(true);
    expect(s.wrapper.find('[data-testid="expense-category-supplies"]').exists()).toBe(false);
  });

  it('shows the no-permission view instead of zeroes when the figures are null', async () => {
    const s = await setup();
    await show(s, balance({ period: '2026-12', income: null, expenses: null, result: null, vat_output: null, vat_input: null, vat_due: null, vat_to_offset: null, payable: null }));
    expect(s.wrapper.findComponent(ReportRestricted).exists()).toBe(true);
    expect(s.wrapper.findComponent(BarChart).exists()).toBe(false);
    expect(s.wrapper.findAllComponents(StatCard).map((card) => card.props('testid'))).toEqual(['expense-stat-review', 'expense-stat-no-data']);
  });

  it('shows the no-permission view in a period that has not started when what is owed is null', async () => {
    const s = await setup('en', '/expense/dashboard?period=2027-01');
    refuse(s, '2027-01');
    await s.result('expense.balance.payable', payable({ payable: null, upcoming: [] }));
    expect(s.wrapper.findComponent(ReportRestricted).exists()).toBe(true);
  });

  it('says why the balance failed and retries', async () => {
    const s = await setup();
    s.net.lastStream().push(errorFrame(subId(s.client, 'expense.balance.summary', { period: '2026-12' }), 'expense.boom'));
    await flush();
    expect(s.wrapper.getComponent(InlineFeedback).props('heading')).toBe('The balance could not be loaded');
    const reconnect = vi.spyOn(s.client.stream, 'reconnect');
    await s.wrapper.get('[data-testid="expense-balance-retry"]').trigger('click');
    expect(reconnect).toHaveBeenCalledOnce();
  });

  it('says the breakdown could not load, on its own, instead of no data or loading for ever', async () => {
    const s = await setup();
    await s.result('expense.balance.summary', balance({ period: '2026-12' }));
    s.net.lastStream().push(errorFrame(subId(s.client, 'expense.balance.breakdown', { period: '2026-12' }), 'expense.boom'));
    await flush();
    await s.result('expense.balance.payable', payable());
    const blocks = [s.wrapper.getComponent(BarChart), ...s.wrapper.findAllComponents(ExpenseBars)].map((block) => block.props());
    expect(blocks.map(({ loading, error }) => [loading, error])).toEqual(Array(3).fill([false, true]));
    expect(s.wrapper.getComponent(UpcomingList).props()).toMatchObject({ rows: payable().upcoming, loading: false, error: false });
    expect(s.wrapper.find('[data-testid="expense-balance-retry"]').exists()).toBe(false);
  });

  it('says the due dates could not load, on their own, and retries them', async () => {
    const s = await setup();
    await s.result('expense.balance.summary', balance({ period: '2026-12' }));
    await s.result('expense.balance.breakdown', BREAKDOWN);
    expect(s.wrapper.getComponent(UpcomingList).props('loading')).toBe(true);
    s.net.lastStream().push(errorFrame(subId(s.client, 'expense.balance.payable'), 'expense.boom'));
    await flush();
    const upcoming = s.wrapper.getComponent(UpcomingList);
    expect([upcoming.props('loading'), upcoming.props('error')]).toEqual([false, true]);
    expect(s.wrapper.getComponent(BarChart).props('error')).toBe(false);
    const reconnect = vi.spyOn(s.client.stream, 'reconnect');
    await s.wrapper.get('[data-testid="expense-due-retry"]').trigger('click');
    expect(reconnect).toHaveBeenCalledOnce();
  });

  it('says under the picker that the period has not started, as no data rather than a failed load', async () => {
    const s = await setup('en', '/expense/dashboard?period=2027-01');
    refuse(s, '2027-01');
    await s.result('expense.balance.payable', payable());
    expect(s.wrapper.get('[data-testid="expense-period-error"]').text()).toBe('That period has not started yet.');
    expect(s.wrapper.find('[data-testid="expense-balance-retry"]').exists()).toBe(false);
    expect(balanceCards(s).map((card) => [card.props('loading'), card.props('error')])).toEqual(Array(7).fill([false, false]));
    const chart = s.wrapper.getComponent(BarChart);
    expect([chart.props('loading'), chart.props('error')]).toEqual([false, false]);
    expect(s.wrapper.findAllComponents(ExpenseBars).map((bars) => [bars.props('loading'), bars.props('error')])).toEqual(Array(2).fill([false, false]));
  });

  it('keeps what is owed today and the next due dates in a period that has not started', async () => {
    const s = await setup('en', '/expense/dashboard?period=2027-01');
    refuse(s, '2027-01');
    await s.result('expense.balance.payable', payable());
    const owed = balanceCards(s).find((card) => card.props('testid') === 'expense-balance-payable');
    expect([owed?.props('value'), owed?.props('note')]).toEqual(['€363.00', '3 unpaid expenses']);
    expect(s.wrapper.getComponent(UpcomingList).props('rows')).toEqual(payable().upcoming);
    expect(s.params('expense.balance.payable')).toEqual([{}]);
  });

  it('says the app is not active instead of a page of failed figures', async () => {
    const s = await setup();
    s.net.lastStream().push(errorFrame(subId(s.client, 'expense.balance.summary', { period: '2026-12' }), 'app_inactive'));
    await flush();
    expect(s.wrapper.findAllComponents(StatCard)).toHaveLength(0);
    expect(s.wrapper.getComponent(InlineFeedback).props('heading')).toBe('This app is not active in this business');
  });

  it('speaks Spanish', async () => {
    const s = await setup('es');
    await show(s, balance({ period: '2026-12', vat_due: 0, vat_to_offset: 1000 }));
    expect(s.wrapper.text()).toContain('IVA a compensar');
    expect(s.wrapper.text()).toContain('Suministros');
    expect(sections(s).map((section) => section.props('title'))).toEqual([
      'Gastos por mes', 'Gastos por categoría', 'Proveedores con más gasto', 'Últimos por revisar', 'Próximos vencimientos',
    ]);
    expect(s.wrapper.getComponent(BarChart).props('labels')).toEqual(['nov', 'dic']);
  });

  it('says the breakdown could not be read when the server answers the live connection with an error before it came', async () => {
    const mounted = await mountExpense(ExpenseReport, { locale: 'en', path: '/expense/dashboard?period=2026-12' });
    mounted.net.refuseLive(() => new Response('Service unavailable', { status: 503 }));
    await mounted.clock.advance(150);
    await flush();
    const bars = mounted.wrapper.findAllComponents(ExpenseBars);
    expect(bars.length > 0).toBe(true);
    expect(bars.map((bar) => [bar.props('loading'), bar.props('error')])).toEqual(bars.map(() => [false, true]));
  });
});
