// The Expenses list (EXPENSE-F10) under an expense opened from it: Ionic keeps it mounted, and the expense's address
// says nothing of the list, so its period, its page and what it asks for stay as they were until the person is back.
import { describe, expect, it } from 'vitest';

import { expensePage, expenseRow } from '../__tests__/fixtures';
import { flush, mountExpense, onListDay } from '../__tests__/mount-expense';
import ExpenseList from './ExpenseList.vue';

const ROWS = Array.from({ length: 10 }, (_, n) => expenseRow({ id: `e${n + 51}` }));
const NEWEST = { sort: 'created_at', dir: 'desc' };

/** The list at `query`, with the ten expenses of its second page on view. */
async function secondPage(query: string) {
  const s = await mountExpense(ExpenseList, { path: `/expense/expenses?${query}` });
  await s.live();
  await s.result('expense.expense.list', expensePage({ rows: ROWS, total: 60, offset: 50 }));
  const address = () => Object.fromEntries(Object.entries(s.router.currentRoute.value.query));
  const asked = () => s.params('expense.expense.list');
  const rows = () => s.wrapper.findAll('[data-testid="expense-table-row"]').length;
  return { ...s, address, asked, rows };
}

const PERIODS: [string, Record<string, string>][] = [
  ['', { date_from: '2026-12-01', date_to: '2026-12-31' }],
  ['period=all', {}],
  ['period=2026-10&date_from=2026-10-01&date_to=2026-10-31', { date_from: '2026-10-01', date_to: '2026-10-31' }],
  ['period=2026-Q3&date_from=2026-07-01&date_to=2026-09-30', { date_from: '2026-07-01', date_to: '2026-09-30' }],
  ['period=2026-H1&date_from=2026-01-01&date_to=2026-06-30', { date_from: '2026-01-01', date_to: '2026-06-30' }],
  ['period=2025&date_from=2025-01-01&date_to=2025-12-31', { date_from: '2025-01-01', date_to: '2025-12-31' }],
  ['period=2026-11-03/2026-12-09&date_from=2026-11-03&date_to=2026-12-09', { date_from: '2026-11-03', date_to: '2026-12-09' }],
  ['period=2025', { date_from: '2025-01-01', date_to: '2025-12-31' }],
  ['date_from=2026-07-01&date_to=2026-09-30', { date_from: '2026-07-01', date_to: '2026-09-30' }],
];

describe('ExpenseList under an expense', () => {
  onListDay();

  it.each(PERIODS)('at «%s» it keeps its period and its second page, there and back and forward again', async (period, dates) => {
    const query = [period, 'page=2'].filter(Boolean).join('&');
    const s = await secondPage(query);
    const said = Object.fromEntries(new URLSearchParams(query));
    const second = [{ ...dates, ...NEWEST, limit: 50, offset: 50 }];
    expect(s.asked()).toEqual(second);

    const picker = s.wrapper.get('.expense-period').html();
    await s.router.push('/expense/expenses/e51');
    await flush();
    for (const step of ['back', 'forward', 'back'] as const) {
      expect(s.asked()).toEqual(second);
      expect(s.wrapper.get('.expense-period').html()).toBe(picker);
      s.router[step]();
      await flush();
      await flush();
    }
    expect(s.address()).toEqual(said);
    expect(s.asked()).toEqual(second);
    expect(s.rows()).toBe(10);
  });

  it('with a search and a filter beside the period, the page stays too', async () => {
    const query = 'period=all&search=luz&kind=invoice&page=2';
    const s = await secondPage(query);
    const second = [{ search: 'luz', kind: 'invoice', ...NEWEST, limit: 50, offset: 50 }];
    await s.router.push('/expense/expenses/e51');
    await flush();
    expect(s.asked()).toEqual(second);
    s.router.back();
    await flush();
    await flush();
    expect(s.address()).toEqual(Object.fromEntries(new URLSearchParams(query)));
    expect(s.asked()).toEqual(second);
  });

  it('another period, picked on the list or named by a link to it, still starts from the first page', async () => {
    const s = await secondPage('period=all&page=2');
    await s.wrapper.get('[data-testid="expense-period-type"]').trigger('ionChange', { detail: { value: 'year' } });
    await flush();
    await flush();
    expect(s.address()).toEqual({ period: '2026', date_from: '2026-01-01', date_to: '2026-12-31' });
    expect(s.asked()).toEqual([{ date_from: '2026-01-01', date_to: '2026-12-31', ...NEWEST, limit: 50, offset: 0 }]);

    await s.router.push('/expense/dashboard');
    await s.router.push('/expense/expenses?status=unpaid&period=all');
    await flush();
    await flush();
    expect(s.asked()).toEqual([{ status: 'unpaid', ...NEWEST, limit: 50, offset: 0 }]);
  });
});
